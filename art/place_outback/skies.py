"""The two skies of the red land, painted from numbers alone with the tools of art/place_savanna/skies.py:
outback_low   the sun is nearly down behind us: deep blue ahead, over a band of rose and lilac, with a few thin streaks of cloud that still have light
outback_dust  a wall of red dust stands ahead, boiling at its upper edge; the sun is a pale disc beside it
Run from the root of the checkout: python art/place_outback/skies.py low dust [--look <folder>]"""
import importlib.util
import sys
from pathlib import Path

import cv2
import numpy as np

sys.dont_write_bytecode = True
at = importlib.util.spec_from_file_location('plain_skies', Path(__file__).resolve().parents[1] / 'place_savanna/skies.py')
S = importlib.util.module_from_spec(at)
at.loader.exec_module(S)
W, H, EL, smooth, away, noise, ramp = S.W, S.H, S.EL, S.smooth, S.away, S.noise, S.ramp
rgb = lambda *c: np.array(c, np.float32)


def even(c, light):
    """as much light on the ground as asked for; what lies under the horizon is only a light for things seen from below"""
    under = np.clip(-EL / .3, 0, 1)[..., None]
    c = c * (1 - under) + rgb(.60, .27, .12) * under
    w = np.maximum(np.sin(EL), 0) * np.cos(EL)
    return np.maximum(c * light / ((c @ S.bm.LUMA * w).sum() / (w.sum() * W)), 0)


def low():
    sun, high = S.radians(200), .17
    turn = away(sun) / np.pi      # 0 towards the sun, 1 ahead of us
    el = np.maximum(EL, 0)
    d = np.arccos(np.clip(np.cos(EL) * np.cos(high) * np.cos(away(sun)) + np.sin(EL) * np.sin(high), -1, 1)).astype(np.float32)
    lit = ramp(el, (0, (2.6, 1.25, .42)), (.06, (2.4, 1.36, .56)), (.16, (1.6, 1.26, .86)), (.34, (.74, .88, 1.05)), (.7, (.27, .46, .86)), (1.57, (.10, .21, .52)))
    # ahead: the shadow of the earth, grey blue, comes up first; over it the last light on the haze, rose and then lilac; and then the blue gets deep quickly
    dark = ramp(el, (0, (.62, .50, .52)), (.035, (.74, .54, .55)), (.09, (1.06, .60, .50)), (.16, (.94, .66, .68)), (.27, (.50, .56, .80)), (.48, (.185, .33, .70)), (.9, (.080, .185, .50)), (1.57, (.055, .135, .40)))
    k = np.repeat(smooth(.10, .80, turn), H, 0)[..., None]
    c = lit * (1 - k) + dark * k + np.exp(-(d / .5) ** 1.4)[..., None] * rgb(2.0, 1.1, .42) + np.exp(-(d / .08))[..., None] * rgb(18., 11., 4.6)
    # streaks of ice, very high, combed by one wind: rose where the sun reaches them from below
    rng = np.random.default_rng(41)
    comb = noise(rng, 9, 34, 5, .62)
    patch = noise(rng, 5, 5, 3, .5)
    slant = np.roll(comb, W // 9, 1) * .35 + comb * .65
    cover = np.clip(smooth(.25, 1.7, slant + .75 * patch) * smooth(.05, .16, EL) * smooth(1.25, .5, EL), 0, 1) * .62
    near = np.exp(-(d / 1.3) ** 2)[..., None]
    c = c * (1 - cover[..., None]) + (rgb(1.32, .80, .66) * (1 - near) + rgb(3.0, 1.75, .85) * near) * cover[..., None]
    S.finish('outback_low', 'painted', even(c, 1.45), 'none', (sun - float(np.pi), high, rgb(20.0, 12.0, 5.6)))


def dust():
    sun, high = S.radians(225), .30
    ahead = sun - .55
    a = away(ahead)
    rng = np.random.default_rng(93)
    el = np.maximum(EL, 0)
    d = np.arccos(np.clip(np.cos(EL) * np.cos(high) * np.cos(away(sun)) + np.sin(EL) * np.sin(high), -1, 1)).astype(np.float32)
    c = ramp(el, (0, (1.30, .66, .30)), (.12, (1.22, .68, .35)), (.4, (.92, .62, .42)), (.9, (.56, .50, .46)), (1.57, (.42, .44, .48))) * np.ones((H, W, 1), np.float32)
    veil = noise(rng, 7, 26, 5, .6)
    c *= (1 + .10 * veil * smooth(1.2, .3, EL))[..., None]
    c = c + np.exp(-(d / .42) ** 1.3)[..., None] * rgb(1.5, .85, .40) + np.exp(-(d / .060) ** 2.6)[..., None] * rgb(7.5, 5.2, 3.0)
    # the wall is built of heads, as such a cloud really is: every one a round thing lit from above and from the side of the sun, the high ones behind, the low ones before them
    px = W / (2 * np.pi)
    uneven = noise(rng, 7, 2, 3, .5)[H // 2 - 30]
    top = lambda x: (.215 + .050 * float(uneven[int(x) % W])) * float(smooth(1.95, .95, np.float32(abs(np.angle(np.exp(1j * (x / px - ahead)))))) * .86 + .14)
    light = np.array([.50, .72, .48]); light /= np.linalg.norm(light)
    heads = []
    for n, lo, hi, reach in ((900, .040, .085, .80), (2600, .018, .040, .98), (5200, .007, .018, 1.10)):
        for _ in range(n):
            x = rng.uniform(0, W); t = rng.random() ** .62; r = rng.uniform(lo, hi) * (.45 + .55 * min(1, top(x) / .2)); heads.append((x, top(x) * t * reach, r, t))
    heads.sort(key=lambda q: -q[1] + .55 * q[2] * rng.uniform(-1, 1))
    for x, e, r, t in heads:
        R = max(1.5, r * px); cy = (.5 - e / np.pi) * H; x0, x1, y0, y1 = int(x - R), int(x + R) + 1, max(0, int(cy - R)), min(H, int(cy + R) + 1); u = (np.arange(x0, x1) + .5 - x) / R; v = -(np.arange(y0, y1) + .5 - cy) / R; U, V = np.meshgrid(u, v); q = U * U + V * V
        z = np.sqrt(np.maximum(0, 1 - q)); lit = np.clip((U * light[0] + V * light[1] + z * light[2]) * .62 + .30, 0, 1) ** 1.25; edge = np.clip((1 - q) * 2.1, 0, 1)[..., None] * (.80 if R > 6 else .62)
        height = np.clip(e / max(top(x), .02), 0, 1.1); far = .5 + .5 * height; col = (np.array([.245, .088, .036]) * (1 - lit[..., None]) + np.array([1.30, .60, .27]) * lit[..., None]) * far; at_ = np.arange(x0, x1) % W; c[y0:y1, at_] = c[y0:y1, at_] * (1 - edge) + col.astype(np.float32) * edge
    # the lower it is the more dust hangs between it and us
    haze = np.exp(-(np.maximum(EL, 0) / .075) ** 1.1)[..., None] * .82
    c = c * (1 - haze) + rgb(.92, .43, .19) * haze
    S.finish('outback_dust', 'painted', even(c, 1.0), 'none', (sun - float(np.pi), high, rgb(4.2, 2.5, 1.25)))


if __name__ == '__main__':
    if 'low' in sys.argv:
        low()
    if 'dust' in sys.argv:
        dust()
