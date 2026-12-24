"""The two skies of Christmas night, from CC0 scans: a moon just risen, and a high moon.
    <python with numpy, OpenCV, PIL> art/place_noel/sky.py <folder with <source>/sky.hdr> [noel_eve noel_night]"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, 'art/ground')
real = Path.read_text
Path.read_text = lambda self, *a, **k: '{}' if self.name == 'catalog.json' and not self.exists() else real(self, *a, **k)
import build_maps as maps

SKIES = {
    'noel_eve': ('qwantani_moonrise_puresky', 'noel', 'sun', .060),
    'noel_night': ('qwantani_moon_noon_puresky', 'noel', 'sun', .030),
}
cut = maps.remove_sun


def remove_moon(rgb, mode):
    """where the disc was cut out of its own glare a level patch stays behind, a grey plate in the sky: the light round the moon falls off evenly again"""
    az, el, light, disc = cut(rgb, mode); h, w = rgb.shape[:2]; END = 26.
    up = ((.5-(np.arange(h, dtype=np.float32)+.5)/h)*np.pi)[:, None]; along = (((np.arange(w, dtype=np.float32)+.5)/w-.5)*2*np.pi)[None, :]
    away = np.degrees(np.arccos(np.clip(np.sin(up)*np.sin(el)+np.cos(up)*np.cos(el)*np.cos(along-az), -1, 1))); near = (away < END+1) & (up > .02)
    ring = away[near]; k = np.minimum((ring*2).astype(int), int(END*2)+1); count = np.maximum(np.bincount(k), 1); at = np.arange(len(count))/2+.25; soft = np.ones(5)/5
    for c in range(3):
        mean = np.bincount(k, rgb[..., c][near])/count; mean = np.convolve(np.pad(mean, 2, mode='edge'), soft, mode='valid'); edge = mean[int(END*2)-1]; fall = lambda a: np.exp(-a/5.)*.42+np.exp(-a/1.6)*.35
        want = edge*(1+(1, .97, .92)[c]*(fall(ring)-fall(END))); rgb[..., c][near] *= want/np.interp(ring, at, mean)
    return az, el, light, disc


maps.remove_sun = remove_moon
maps.ROOT = Path(sys.argv[1])
maps.PLAN['sky'].update(SKIES)
maps.ART.mkdir(parents=True, exist_ok=True)
for name in sys.argv[2:] or SKIES:
    maps.update_manifest(maps.SKY/'sky.json', {name: maps.sky(name)})
