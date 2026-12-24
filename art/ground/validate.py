"""Validate the delivered packs, derived light data, and download budgets."""
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image, JpegImagePlugin

from build_maps import PLAN, LUMA, direction, sh_basis

A = Path('assets')
ART = Path('art/ground/renders')
PLACES = ('glen','jarvi','col','terra','fjell')
used = {place:set() for place in PLACES}


def asset(group, file, places):
    path = A/group/file
    assert path.is_file() and path.stat().st_size > 0, path
    for place in places:
        used[place].add(path)
    return path


def manifest(group):
    return json.loads(asset(group,group+'.json',PLACES).read_text())


def dimensions(path, format, size, chroma=None):
    with Image.open(path) as im:
        assert im.format == format and im.size == size, (path,im.format,im.size)
        if chroma is not None:
            assert JpegImagePlugin.get_sampling(im)==chroma,(path,'chroma subsampling')
        im.load()


def check_ground(data):
    assert set(data)==set(PLAN['ground'])
    for name,p in data.items():
        side = PLAN['ground'][name][1]
        assert side==p['resolution'] and min(p['sizeMeters'])>0 and p['heightMeters']>0,name
        for key,file in p['textures'].items():
            path = asset('ground',file,p['places'])
            dimensions(path,'WEBP' if key=='col' else 'JPEG',(side,side),None if key=='col' else 0)
        with Image.open(A/'ground'/p['textures']['nrh']) as image:
            height = np.asarray(image)[...,2]
            assert height.min() <= 5 and height.max() >= 250, name
        with Image.open(A/'ground'/p['textures']['ra']) as image:
            ra = np.asarray(image)
            assert ra[...,2].max() <= 1, name
            assert abs(ra[...,0].mean()/255 - p['averageRoughness']) < 1e-4, name
        assert abs(np.dot(p['averageAlbedoRgb'],LUMA)-p['averageAlbedo']) < 1e-4,name


def check_rocks(data):
    assert len(data)==19
    for name,p in data.items():
        path = asset('rocks',p['file'],p['places'])
        raw = path.read_bytes()
        magic,version,length,json_length,kind = struct.unpack_from('<4sIII4s',raw)
        assert (magic,version,length,kind)==(b'glTF',2,len(raw),b'JSON'),path
        gltf = json.loads(raw[20:20+json_length])
        assert not {'materials','images','textures','cameras'}.intersection(gltf),name
        nodes = {node['name']:node for node in gltf['nodes']}
        expected = [f'stone_{i}' for i in range(8)] if name=='pebbles' else ['lod0','lod1','lod2']
        assert set(nodes)==set(expected), name
        for i,node in enumerate(expected):
            prim, = gltf['meshes'][nodes[node]['mesh']]['primitives']
            aa = prim['attributes']
            assert {'POSITION','NORMAL','TEXCOORD_0','COLOR_0'}.issubset(aa), (name,node)
            assert not {'translation','rotation','scale','matrix'}.intersection(nodes[node]), (name,node)
            lo,hi = (gltf['accessors'][aa['POSITION']][x] for x in ('min','max'))
            assert abs(lo[1]) < 1e-5 < hi[1], (name,node,lo,hi)
            count = gltf['accessors'][prim['indices']]['count']//3
            assert count == p['triangles'][i], (name,node,count)
            if name=='pebbles':
                assert 60 <= count <= 160 and .0299 <= max(hi[0]-lo[0],hi[2]-lo[2]) <= .1201,(name,node)
            elif name.startswith('wall_'):
                assert mathclose(hi[0]-lo[0],2.0) and mathclose(hi[1],1.1), (name,node)
                assert count <= (5000,1200,200)[i], (name,node,count)
            else:
                limits = (8000,2000,400) if name.startswith('cliff_') else (3000,800,160)
                assert count <= limits[i], (name,node,count)
        for key,file in p['textures'].items():
            tex = asset('rocks',file,p['places'])
            dimensions(tex,'WEBP' if key=='col' else 'JPEG',(1024,1024),0 if key!='col' else None)
            if key=='mat':
                with Image.open(tex) as material:
                    assert np.asarray(material)[...,2].max() <= 1, tex


def mathclose(a,b):
    return abs(a-b)<1e-5


def check_sky(data):
    assert set(data)==set(PLAN['sky'])
    up = sh_basis(0,1,0)
    for name,p in data.items():
        base = asset('sky',p['base'],[p['place']])
        gain = asset('sky',p['gain'],[p['place']])
        dimensions(base,'JPEG',(4096,2048))
        dimensions(gain,'JPEG',(1024,512))
        dimensions(ART/(name+'.jpg'),'JPEG',(1024,512))
        sky = np.array(p['skyIrradiance'])
        assert np.allclose(up@np.array(p['sh']),sky,rtol=1e-6,atol=1e-7),name
        assert np.allclose(direction(p['azimuth'],p['elevation']),p['sunDirection'],atol=1e-6),name
        assert abs(np.linalg.norm(p['sunDirection'])-1) < 1e-6 and np.asarray(p['horizonColors']).shape==(8,3),name
        assert p['gainRange']>0 and min(sky)>0 and np.all(np.isfinite(p['sh'])),name
        luminance = (sky@LUMA + p['sunIrradiance']*max(0,np.sin(p['elevation'])))*p['exposure']/np.pi
        assert abs(luminance-PLAN['sky'][name][-1])<1e-5, (name,luminance)


def report_sources(ground,rocks,sky):
    from build_maps import CATALOG
    out = [
        '# Ground asset sources', '',
        'The delivered maps and geometry adapt CC0 assets. [Poly Haven licence](https://polyhaven.com/license), [ambientCG licence](https://docs.ambientcg.com/license/).',
        '',
        '| Delivered assets | Source | Author | Licence |',
        '| --- | --- | --- | --- |',
    ]
    groups = {}
    for data in (ground,rocks,sky):
        for name,meta in data.items():
            groups.setdefault(meta['source'],[]).append(name)
    for source,names in groups.items():
        if source.startswith('ambientCG:'):
            id = source.split(':',1)[1]
            url = f'https://ambientcg.com/a/{id}'
            title,authors = f'Ice {id[-3:]}','ambientCG (Lennart Demes)'
        else:
            data = CATALOG[source]
            url = f'https://polyhaven.com/a/{source}'
            title,authors = data['name'],', '.join(data['authors'])
        out.append(f'| {", ".join(names)} | [{title}]({url}) | {authors} | CC0 |')
    Path('art/ground/SOURCES.md').write_text('\n'.join(out)+'\n')


if __name__ == '__main__':
    ground,rocks,sky = (manifest(g) for g in ('ground','rocks','sky'))
    check_ground(ground)
    check_rocks(rocks)
    check_sky(sky)
    all_assets = sorted({path for files in used.values() for path in files})
    bytes_all = sum(path.stat().st_size for path in all_assets)
    assert bytes_all <= 75_000_000, bytes_all
    for place,paths in used.items():
        sizes = {group:sum(p.stat().st_size for p in paths if p.parts[1]==group)
                 for group in ('ground','rocks','sky')}
        print(f'{place:>5s}  {sum(sizes.values())/1e6:6.2f} MB '
              + ' / '.join(f'{group} {size/1e6:.2f} MB' for group,size in sizes.items()))
    print(f'Total {bytes_all/1e6:.2f} MB across {len(all_assets)} files')
    report_sources(ground,rocks,sky)
