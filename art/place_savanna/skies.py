"""The two skies of the plains. Both start from a CC0 capture; light and colour are then shaped in linear light:
savanna_gold   the clouds that run together at the horizon catch a sun that has just risen
savanna_storm  the rain bank of the capture becomes a black wall with a lifted shelf and rain under it; the sun stands on the clear side
Run from the root of the checkout: python art/place_savanna/skies.py gold storm [--look <folder>]"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'ground'))
import cv2
import numpy as np
import build_maps as bm

cv2.setNumThreads(1)
LOOK = '--look' in sys.argv   # a quick small picture for the eye instead of the finished files
W, H = (1024, 512) if LOOK else (4096, 2048)
AZ = ((np.arange(W) + .5) / W * 2 * np.pi).astype(np.float32)[None, :]          # 0 at the left edge of the picture
EL = ((.5 - (np.arange(H) + .5) / H) * np.pi).astype(np.float32)[:, None]


def load(source):
    a = cv2.imread(str(bm.ROOT / source / 'sky.hdr'), cv2.IMREAD_UNCHANGED)[..., ::-1]
    return np.maximum(cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA), 0).astype(np.float32)


def radians(x):
    return float(np.radians(x))   # a plain number keeps 32-bit pictures at 32 bits


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def away(az):
    return np.abs(np.angle(np.exp(1j * (AZ - az)))).astype(np.float32)


def noise(rng, cells_x, cells_y, octaves=5, gain=.5):
    """Tiles round the horizon."""
    out = np.zeros((H, W), np.float32)
    amp, total = 1., 0.
    for _ in range(octaves):
        n = rng.standard_normal((cells_y + 1, cells_x)).astype(np.float32)
        n = np.pad(n, ((0, 0), (1, 2)), mode='wrap')
        x = (np.arange(W, dtype=np.float32) + .5) / W * cells_x + 1
        y = (np.arange(H, dtype=np.float32) + .5) / H * cells_y
        mx, my = np.meshgrid(x, y)
        out += amp * cv2.remap(n, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        total += amp * amp
        amp *= gain
        cells_x, cells_y = cells_x * 2, cells_y * 2
        if cells_x > W // 2:
            break
    return out / total ** .5


def finish(name, source, color, mode, sun=None):
    color = color.astype(np.float32)
    assert np.isfinite(color).all()
    if LOOK:
        x = color[:H // 2 + 20] / float(np.median(color[:H // 2] @ bm.LUMA)) * .30
        x = np.clip(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2)
        cv2.imwrite(str(Path(sys.argv[-1]) / f'{name}.jpg'), cv2.resize((x[..., ::-1] * 255).astype(np.uint8), (2048, 1064)), [cv2.IMWRITE_JPEG_QUALITY, 88])
        return
    folder = bm.ROOT / f'_{name}'
    folder.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(folder / 'sky.hdr'), color[..., ::-1])
    bm.PLAN['sky'][name] = [folder.name, 'savanna', mode, 1.0]
    entry = bm.sky(name)
    entry['source'] = source
    if sun:
        az, el, rgb = sun
        d = bm.direction(np.float32(az), np.float32(el)).astype(float).tolist()
        y = float(np.dot(rgb, bm.LUMA))
        entry.update(azimuth=float(az), elevation=float(el), sunDirection=d, sunColor=[float(c / y) for c in rgb],
                     sunIrradiance=y, sunIrradianceRgb=[float(c) for c in rgb], castsShadows=True)
    bm.update_manifest(bm.SKY / 'sky.json', {name: entry})


def ramp(x, *stops):
    """colours at heights, straight lines between them"""
    at = [s[0] for s in stops]
    return np.stack([np.interp(x, at, [s[1][i] for s in stops]) for i in range(3)], -1).astype(np.float32)


HIGH = .150     # the sun over the horizon, in radians
SUN = np.array([20.0, 13.0, 6.6])


def gold():
    """The capture lends its clouds; the air behind them is a clear morning: blue overhead, rose over the shoulder, gold where the sun has come up."""
    source = 'scythian_tombs_puresky'
    c = load(source)
    sun = radians(215.5)
    lum = c @ bm.LUMA
    d = np.arccos(np.clip(np.cos(EL) * np.cos(HIGH) * np.cos(away(sun)) + np.sin(EL) * np.sin(HIGH), -1, 1)).astype(np.float32)
    wrap = lambda x, r: cv2.GaussianBlur(np.pad(x, ((0, 0), (W // 8, W // 8)), mode='wrap'), (0, 0), r * W / 1024)[:, W // 8:-W // 8]
    # cloud is what has no colour of its own and is brighter than what lies round it: streaks with air between them instead of one milky sheet
    blue = np.clip((c[..., 2] / np.maximum(c[..., 0], 1e-5) - 1.02) / .55, 0, 1)
    detail = lum / wrap(lum, 34)
    fine = lum / wrap(lum, 5)
    el = np.maximum(EL, 0)
    cover = np.clip((1 - blue) * smooth(.86, 1.20, detail) * 1.05, 0, 1) * smooth(.015, .14, EL)
    cover = np.clip(wrap(cover, 1.2) * (.72 + .28 * smooth(.9, 1.05, fine)), 0, .90)[..., None]
    # the air
    turn = away(sun) / np.pi                                                     # 0 towards the sun, 1 behind us
    east = ramp(el, (0, (1.95, .86, .26)), (.05, (2.05, 1.00, .36)), (.14, (1.55, 1.08, .68)), (.27, (.84, .86, .92)), (.52, (.34, .52, .88)), (1.57, (.12, .24, .54)))
    west = ramp(el, (0, (.58, .54, .64)), (.05, (.70, .58, .66)), (.12, (.88, .70, .68)), (.22, (.56, .66, .88)), (.45, (.24, .45, .84)), (1.57, (.10, .24, .58)))
    k = np.repeat(smooth(.12, .86, turn), H, 0)[..., None]
    air = east * (1 - k) + west * k
    near = np.exp(-(d / .55) ** 1.5)[..., None]
    halo = np.exp(-(d / .085) ** 1.05)[..., None]                                # so that the disc stands in fire and not alone in the sky
    air = air + near * np.array([1.9, 1.02, .36], np.float32) * .95 + halo * np.array([15., 9.0, 3.6], np.float32)
    # the clouds: gold with a burning edge towards the sun, rose across, lilac in their own shade
    lit = np.exp(-(d / 1.15) ** 2)[..., None]
    side = np.array([1.12, .82, .72], np.float32) * (1 - lit) + np.array([2.45, 1.34, .54], np.float32) * lit
    shade = np.array([.44, .45, .60], np.float32) * (1 - lit) + np.array([.86, .58, .48], np.float32) * lit
    # seen against the light a thin cloud is bright and a thick one dark: no outline, only a darker heart
    b = np.clip(.80 + 2.4 * (fine - 1) - .55 * smooth(.55, .92, wrap(cover[..., 0], 4)) * smooth(1.06, .92, fine), 0, 1)[..., None]
    cloud = shade * (1 - b) + side * b
    cloud = cloud * (1 + 1.3 * np.exp(-(d / .40) ** 1.4))[..., None] + halo * np.array([9., 5.2, 2.0], np.float32)
    # high clouds are thinner overhead and no brighter than the air can make them
    cloud = cloud * (1 - .30 * smooth(.5, 1.3, EL))[..., None]
    c = air * (1 - cover) + cloud * cover
    # what lies under the horizon is only a light for things seen from below
    under = np.clip(-EL / .35, 0, 1)[..., None]
    c = c * (1 - under) + np.array([.62, .40, .24], np.float32) * under
    grain = np.random.default_rng(3).normal(0, .006, (H, W, 1)).astype(np.float32)
    c = np.maximum(c * (1 + grain), 0)
    w = np.maximum(np.sin(EL), 0) * np.cos(EL)
    c *= 1.62 / ((c @ bm.LUMA * w).sum() / (w.sum() * W))       # as much light on the ground as under the other skies
    finish('savanna_gold', source, c, 'none', (sun - float(np.pi), HIGH, SUN))


def storm():
    source = 'farm_field_puresky'
    c = load(source)
    lum = c @ bm.LUMA
    mid = float(np.median(lum[:H // 2]))
    wall, sun = radians(158), radians(338)
    rng = np.random.default_rng(77)
    a = away(wall)
    lumps = noise(rng, 11, 8, 6, .55)
    scale = W / 1024
    # the capture has its sun behind this cloud; here it stands on the other side, so the glare goes
    side = smooth(2.05, 1.25, a)
    soft = cv2.GaussianBlur(np.pad(lum, ((0, 0), (W // 8, W // 8)), mode='wrap'), (0, 0), 26 * scale)[:, W // 8:-W // 8]
    level = mid * 1.05
    tame = np.where(soft > level, level * (soft / level) ** .30, soft)
    detail = np.clip(lum / soft, .3, 2.2)
    grey = tame * np.maximum(detail, .62) ** (1 + .8 * side) * (detail / np.maximum(detail, .62)) ** .4
    c = c * (1 - side[..., None]) + (c * (grey / np.maximum(lum, 1e-5))[..., None]) * side[..., None]
    # night comes up from the horizon on that side: broad, flat-topped, ragged where cloud meets light
    top = (.60 + .16 * lumps) * smooth(1.78, .95, a)
    dark = smooth(.22, -.42, EL - top) * side
    dark = np.clip(dark * (1 + .55 * (1 - detail)), 0, 1)
    grey = c @ bm.LUMA
    slate = grey[..., None] * np.array([.72, .96, 1.45], np.float32)
    c = c * (1 - .85 * dark[..., None]) + slate * .85 * dark[..., None]
    c *= np.exp(-2.35 * dark)[..., None]
    # rain hangs under it in two or three veils, each with a soft edge; between them the far horizon is a little paler
    x = noise(rng, 5, 2, 2, .5)[H // 2 - 20]
    veil = smooth(.1, 1.1, x)[None, :]
    thread = noise(rng, 70, 2, 4, .7)[H // 2 - 20][None, :]
    mx = ((np.arange(W, dtype=np.float32)[None, :] + np.clip(EL, 0, .6) * .22 / 6.2832 * W) % W).astype(np.float32)
    move = lambda v: cv2.remap(np.repeat(v, 3, 0).astype(np.float32), mx, np.ones_like(mx), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    fall = smooth(.36, .04, EL) * smooth(1.35, .9, a)
    c *= (1 - fall * (.34 * move(veil) + .06 * move(thread) * move(veil)))[..., None]
    pale = np.exp(-(np.maximum(EL, 0) / .10) ** 1.2) * smooth(1.5, .5, a) * (1 - .8 * move(veil))
    c += mid * .042 * pale[..., None] * np.array([.80, 1.0, 1.25], np.float32)
    # the clear side: a warm late light low over the plain, deeper blue above
    s = away(sun)
    clear = smooth(1.9, .9, s)
    blue = np.clip((c[..., 2] / np.maximum(c[..., 0], 1e-5) - 1.10) / .6, 0, 1) * clear
    c = c * ((1 - .32 * blue)[..., None] * (1 + blue[..., None] * np.array([-.10, .0, .10], np.float32)))
    warm = np.exp(-(np.maximum(EL, 0) / .16) ** 1.3) * clear
    c *= 1 + warm[..., None] * np.array([.42, .13, -.28], np.float32)
    ring = np.sqrt((s / .55) ** 2 + ((EL - .26) / .30) ** 2)
    c += mid * 1.2 * np.exp(-ring ** 1.2)[..., None] * np.array([1.25, .97, .62], np.float32)
    finish('savanna_storm', source, c, 'none', (sun - float(np.pi), .25, np.array([1.22, 1.0, .68]) * mid * 6))


if __name__ == '__main__':
    if 'gold' in sys.argv:
        gold()
    if 'storm' in sys.argv:
        storm()
