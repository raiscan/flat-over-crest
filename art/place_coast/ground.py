"""
Fetches and builds the ground pictures and the two skies of the coast with the tools of art/ground. Run from the top of the project:

    cache/ground/venv/bin/python art/place_coast/ground.py fetch
    cache/ground/venv/bin/python art/place_coast/ground.py build [name ...]

Sources, authors and licences: art/place_coast/SOURCES.md. Raw files go to cache/ground/raw, which is never committed.
"""
from pathlib import Path
import json, sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'ground'))
import fetch as F

GROUND = { # source, width, brightness, roughness, relief in metres
    'coast_tarmac': ['asphalt_04', 2048, .118, .66, .012, ['coast']],
    'coast_rock': ['cliff_side', 1024, .150, .80, .140, ['coast']],
    'strand': ['damp_beach_sand', 1024, .270, .58, .014, ['coast']],
}
SKY = {
    'coast_sun': ['kloofendal_38d_partly_cloudy_puresky', 'coast', 'sun', 1.0],
    'coast_gale': ['citrus_orchard_road_puresky', 'coast', 'diffuse', 1.0],
}
SIZE = {'asphalt_04': [4040, 4040], 'cliff_side': [1830, 1830], 'damp_beach_sand': [2000, 2000]} # millimetres, from the library's own list
GREY = {'asphalt_04': (.45, (1., 1., 1.)), 'cliff_side': (.10, (1., 1., .96)), 'damp_beach_sand': (.80, (1.05, 1., .90))} # share of its colour a scan keeps, and a tint


def fetch():
    for source, width, *_ in GROUND.values():
        F.ground(source, width)
    for source, *_ in SKY.values():
        F.sky(source)
    for q in (*GROUND.values(), *SKY.values()):
        print(q[0], sum(f.stat().st_size for f in (F.ROOT / 'raw' / q[0]).iterdir()) // 1024, 'kB')


def build(names):
    catalog = Path('cache/ground/catalog.json')
    catalog.parent.mkdir(parents=True, exist_ok=True)
    if not catalog.exists():
        catalog.write_text(json.dumps({k: {'dimensions': v} for k, v in SIZE.items()}))
    import build_maps as M
    import numpy as np
    M.ART = Path('cache/coast/renders')
    M.ART.mkdir(parents=True, exist_ok=True)
    M.CATALOG.update({k: {'dimensions': v} for k, v in SIZE.items()})
    M.PLAN['ground'].update(GROUND)
    M.PLAN['sky'].update(SKY)
    read, clear = M.read_map, M.remove_sun

    def stormy(rgb, mode): # torn clouds of a calm evening become a gale: hardly any colour, darker rifts, one bright break low over the horizon
        if mode == 'diffuse':
            h, w = rgb.shape[:2]
            light = rgb @ M.LUMA
            mean = float(np.exp(np.mean(np.log(light[:h // 2] + 1e-6))))
            deep = mean * (light / mean) ** 1.55
            deep /= 1 + deep / (7 * mean)
            y = (0.5 - (np.arange(h) + 0.5) / h) * np.pi
            deep *= (1 - 0.45 * np.clip((y - 0.35) / 0.9, 0, 1))[:, None].astype(np.float32)
            keep = 0.22
            rgb[:] = np.minimum(rgb * keep + light[..., None] * (1 - keep), 40 * mean) * (deep / np.maximum(light, 1e-6))[..., None]
        return clear(rgb, mode)
    M.remove_sun = stormy

    def graded(folder, key, width, color=False):
        x = read(folder, key, width, color)
        if key == 'col' and folder.name in GREY:
            keep, tint = GREY[folder.name]
            c = M.decode_srgb(x)
            c = (c * keep + (c @ M.LUMA)[..., None] * (1 - keep)) * np.array(tint, np.float32)
            x = M.encode_srgb(c).astype(np.float32)
        return x
    M.read_map = graded
    write = M.save

    def lighter(path, pixels, **options): # the lane is the largest picture of the place: a little less exact, a third smaller
        if path.name.startswith('coast_tarmac_') and not path.name.endswith('_ra.jpg'):
            options['quality'] = 74
        elif path.name in ('coast_rock_nrh.jpg', 'strand_nrh.jpg'):
            options['quality'] = 82
        return write(path, pixels, **options)
    M.save = lighter
    for plan, folder, make in ((GROUND, M.GROUND, M.ground), (SKY, M.SKY, M.sky)):
        for name in plan:
            if not names or name in names:
                M.update_manifest(folder / (folder.name + '.json'), {name: make(name)})


if __name__ == '__main__':
    fetch() if sys.argv[1:2] == ['fetch'] else build(sys.argv[2:])
