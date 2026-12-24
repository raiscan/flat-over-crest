"""Fetch only published CC0 scans into cache/ground, validating published MD5s."""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import io
import json
from pathlib import Path
import sys
import time
from urllib.request import Request, urlopen
import zipfile

ROOT = Path('cache/ground')
PLAN = json.loads(Path('art/ground/asset_plan.json').read_text())


def get(url):
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=35) as response:
                return response.read()
        except OSError:
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def download(path, info):
    if path.exists() and path.stat().st_size == info.get('size'):
        return
    data = get(info['url'])
    if info.get('md5') and hashlib.md5(data).hexdigest() != info['md5']:
        raise ValueError(f'Corrupt source {path}')
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + '.part')
    tmp.write_bytes(data)
    tmp.replace(path)


def poly(source):
    folder = ROOT / 'raw' / source
    folder.mkdir(parents=True, exist_ok=True)
    manifest = folder / 'files.json'
    if not manifest.exists():
        data = get('https://api.polyhaven.com/files/' + source)
        json.loads(data)
        manifest.write_bytes(data)
    return folder, json.loads(manifest.read_text())


def channel(files, keys, width, formats):
    for key, resolutions in files.items():
        if key.lower() in keys:
            for size in (width, '1k', '2k', '4k'):
                for ext in formats:
                    if ext in resolutions.get(size, {}):
                        return ext, resolutions[size][ext]
    return None, None


def ambient(source):
    folder = ROOT / 'raw' / source
    if (folder / 'ambient.json').exists():
        return
    folder.mkdir(parents=True, exist_ok=True)
    req = 'https://ambientcg.com/api/v2/full_json?include=downloadData&id=' + source
    info = json.loads(get(req))['foundAssets'][0]
    with zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={source}_1K-PNG.zip'))) as z:
        channels = {'Color':'col', 'NormalGL':'normal', 'Displacement':'height',
                    'Roughness':'rough', 'AmbientOcclusion':'ao'}
        for name in z.namelist():
            for suffix, dest in channels.items():
                if name.endswith('_' + suffix + '.png'):
                    (folder / (dest + '.png')).write_bytes(z.read(name))
    (folder / 'ambient.json').write_text(json.dumps(info))


def ground(source, width):
    if source.startswith('ambientCG:'):
        ambient(source.split(':', 1)[1])
        return
    folder, files = poly(source)
    for dest, keys, formats in (
        ('col', {'diffuse', 'diff', 'albedo'}, ['jpg', 'png']),
        ('normal', {'nor_gl'}, ['jpg', 'png']),
        ('height', {'displacement', 'disp', 'bump'}, ['png', 'jpg', 'exr']),
        ('rough', {'roughness', 'rough'}, ['jpg', 'png']),
        ('ao', {'ao', 'ambientocclusion'}, ['jpg', 'png']),
    ):
        ext, info = channel(files, keys, f'{width//1024}k', formats)
        if info:
            download(folder / (dest + '.' + ext), info)
        else:
            print(f'{source}: no {dest} channel', flush=True)


def model(source):
    folder, files = poly(source)
    gltf = files['gltf']['1k']['gltf']
    download(folder / (source + '.gltf'), gltf)
    for item, info in gltf.get('include', {}).items():
        download(folder / item, info)
    for dest, keys in (('arm', {'arm'}), ('ao', {'ao'})):
        ext, info = channel(files, keys, '1k', ['jpg', 'png'])
        if info:
            download(folder / (dest + '.' + ext), info)


def sky(source):
    folder, files = poly(source)
    download(folder / 'sky.hdr', files['hdri']['4k']['hdr'])


def jobs(places, selection):
    for name, (source, width, *params) in PLAN['ground'].items():
        if 'ground' in selection and set(params[-1]) & places:
            yield name, ground, (source, width)
    for name, (source, place, *_) in PLAN['sky'].items():
        if 'sky' in selection and place in places and (name == 'glen_mist' or 'first' not in selection):
            yield name, sky, (source,)
    for source, model_places in PLAN['models'].items():
        if 'models' in selection and set(model_places) & places:
            yield source, model, (source,)


if __name__ == '__main__':
    places = set(sys.argv[1].split(','))
    selection = set(sys.argv[2:] or ['ground','sky','models'])
    failed = []
    with ThreadPoolExecutor(max_workers=5) as pool:
        futures = [(name, pool.submit(func, *args)) for name, func, args in jobs(places, selection)]
        for name, future in futures:
            try:
                future.result()
                print('Fetched', name, flush=True)
            except Exception as error:
                failed.append(name)
                print(f'{name}: {error!r}', flush=True)
    if failed:
        raise SystemExit('Failed: ' + ', '.join(failed))
