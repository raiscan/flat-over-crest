"""The snow of Santa's Wood: a sanded winter road, what the plough threw aside, the wood's floor with needles on it, and what fell tonight.
Usage: <venv with numpy and OpenCV> art/place_noel/ground.py   -> assets/ground/noel_*, entries in ground.json"""
import json
from pathlib import Path

import cv2
import numpy as np

cv2.setNumThreads(1)
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/"assets/ground"
N = 1024
LUMA = np.array([.2126, .7152, .0722], np.float32)
FX, FY = np.fft.rfftfreq(N)*N, np.fft.fftfreq(N)[:, None]*N
F = np.maximum(np.hypot(FX, FY), 1e-3)


def band(rng, low, high, fall=1.):
    """noise that closes at its edges, with waves between `low` and `high` to the picture; middle 0, spread 1"""
    f = np.fft.rfft2(rng.standard_normal((N, N)))*F**-fall/(1+(low/F)**4)/(1+(F/high)**4)
    f[0, 0] = 0; x = np.fft.irfft2(f, (N, N)).astype(np.float32); return x/x.std()


def soft(x, sigma):
    p = int(sigma*4)+2; return cv2.GaussianBlur(np.pad(x, ((p, p), (p, p)), mode="wrap"), (0, 0), sigma)[p:-p, p:-p]


def step(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)


def lumps(rng, count, r0, r1, flat, size):
    """broken pieces lying on each other: blunt tops, steep sides, each a little tilted; radii in metres; the picture of heights and, for each spot, which piece it is"""
    h, who = np.zeros((N, N), np.float32), np.zeros((N, N), np.float32); px = size/N
    for r in np.sort(r0*(r1/r0)**(rng.random(count)**2.4))[::-1]:
        k = int(r/px*1.7)+2; y, x = np.mgrid[-k:k+1, -k:k+1].astype(np.float32)*px; corners = rng.integers(5, 8); d = np.zeros_like(x) # a crooked many-sided outline
        for c in range(corners): a = 6.2832*(c+rng.uniform(-.3, .3))/corners; d = np.maximum(d, (np.cos(a)*x+np.sin(a)*y)/(r*rng.uniform(.62, 1.05)))
        tilt = (rng.normal()*x+rng.normal()*y)/r*.22; body = r*flat*np.clip((1.02-d)*3.2, 0, 1)**.55*(.82+tilt+.18*np.clip(1-d, 0, 1))
        i, j = rng.integers(0, N, 2); rows, cols = (np.arange(i-k, i+k+1) % N)[:, None], np.arange(j-k, j+k+1) % N; under = h[rows, cols]; top = body+np.median(under)*.45*(body > 0); on = top > under
        h[rows, cols] = np.where(on, top, under); who[rows, cols] = np.where(on, rng.random(), who[rows, cols])
    return h, who


def crooked(rng, amount, *pictures):
    """pushes a picture about by some spots, so that nothing stays a circle or a straight line"""
    y, x = np.mgrid[:N, :N].astype(np.float32); dx, dy = (amount*(band(rng, 12, 40)+.45*band(rng, 40, 130)) for _ in range(2)); out = [cv2.remap(p.astype(np.float32), x+dx, y+dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP) for p in pictures]; return out if len(out) > 1 else out[0]


def strewn(rng, spots, long, wide, size, bend=.0):
    """needles and twigs: thin lines, `spots` = where (metres), as a cover from 0 to 1"""
    pad = 64; c = np.zeros((N+2*pad, N+2*pad), np.uint8); k = N/size
    for x, y in spots:
        a = rng.random()*6.28; l = rng.uniform(*long)*k/2; w = max(1, round(rng.uniform(*wide)*k)); p = (x % size)*k+pad, (y % size)*k+pad; m = (p[0]+rng.normal()*bend*l, p[1]+rng.normal()*bend*l); d = np.cos(a)*l, np.sin(a)*l
        q = np.array([[p[0]-d[0], p[1]-d[1]], m, [p[0]+d[0], p[1]+d[1]]]); cv2.polylines(c, [np.round(q*16).astype(np.int32)], False, int(rng.integers(150, 256)), w, cv2.LINE_AA, 4)
    c = c.astype(np.float32)/255; c[pad:2*pad] = np.maximum(c[pad:2*pad], c[-pad:]); c[-2*pad:-pad] = np.maximum(c[-2*pad:-pad], c[:pad]); c[:, pad:2*pad] = np.maximum(c[:, pad:2*pad], c[:, -pad:]); c[:, -2*pad:-pad] = np.maximum(c[:, -2*pad:-pad], c[:, :pad]); return c[pad:-pad, pad:-pad]


def slope(h, size):
    """OpenGL's way round: green looks up the picture"""
    k = N/size/2; x, y = (np.roll(h, 1, 1)-np.roll(h, -1, 1))*k, (np.roll(h, -1, 0)-np.roll(h, 1, 0))*k; l = 1/np.sqrt(x*x+y*y+1); return np.dstack([x*l, y*l])*.5+.5


def jpg(path, rgb, quality):
    ok, data = cv2.imencode(".jpg", np.clip(np.rint(rgb*255), 0, 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, quality, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444, cv2.IMWRITE_JPEG_OPTIMIZE, 1]); assert ok; path.write_bytes(data.tobytes())


def publish(name, col, albedo, normal, height, rough, ao, size, source):
    for _ in range(3): col = np.minimum(1, col*(albedo/(col@LUMA).mean()))
    low, high = np.quantile(height, (.004, .996)); height = np.clip((height-low)/max(high-low, 1e-6), 0, 1); srgb = np.where(col <= .0031308, col*12.92, np.maximum(col, 1e-6)**(1/2.4)*1.055-.055)
    ok, data = cv2.imencode(".webp", np.clip(np.rint(srgb*255), 0, 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 82]); assert ok; (OUT/f"{name}_col.webp").write_bytes(data.tobytes())
    jpg(OUT/f"{name}_nrh.jpg", np.dstack([normal, height]), 88); jpg(OUT/f"{name}_ra.jpg", np.dstack([np.clip(rough, .04, .98), np.clip(ao, 0, 1), np.zeros_like(ao)]), 76)
    mean = col.reshape(-1, 3).mean(0); print(name, round(float(mean@LUMA), 3), round(float(rough.mean()), 3), sum((OUT/f"{name}_{k}").stat().st_size for k in ("col.webp", "nrh.jpg", "ra.jpg"))//1024, "KB", flush=True)
    return {"textures": {"col": f"{name}_col.webp", "nrh": f"{name}_nrh.jpg", "ra": f"{name}_ra.jpg"}, "resolution": N, "sizeMeters": [size, size], "heightMeters": round(float(high-low), 4), "averageAlbedo": round(float(mean@LUMA), 5), "averageAlbedoRgb": mean.round(5).astype(float).tolist(), "averageRoughness": round(float(rough.mean()), 5), "places": ["noel"], "source": source}


def shade(h, sigma, deep): return np.clip(1-np.maximum(0, soft(h, sigma)-h)/deep, .45, 1)


def mix(a, b, t): return a+(np.asarray(b, np.float32)-a)*t[..., None]


def road():
    """pressed by a hundred cars, polished here and there, strewn with sand"""
    rng, size = np.random.default_rng(11), 2.4; crumbs, who = crooked(rng, 3.2, *lumps(rng, 3600, .004, .026, .42, size))
    swell, grain, fine, spots = band(rng, 2, 9), band(rng, 30, 160, .8), band(rng, 120, 500, .3), band(rng, 3, 22); worn = step(.0, 1.2, spots+.35*band(rng, 20, 90)); loose = step(.2, 1.4, band(rng, 5, 40))*(1-worn)
    h = swell*.0016+grain*.00075*(1-.65*worn)+fine*.00022*(1-.5*worn)+np.minimum(crumbs, .009)*loose*.75
    base = np.array([.77, .795, .83], np.float32); col = base*(1+.030*swell+.035*grain*(1-.5*worn)+.02*fine+.06*(who-.5)*loose)[..., None]; col = mix(col, (.52, .60, .68), worn*.50)
    sand = rng.random((int(size*size*520), 2))*size; keep = [p for p in sand if rng.random() < .25+.75*step(-.6, .9, band_at(spots, p, size))]; grit = strewn(rng, keep, (.002, .006), (.0015, .0035), size); dark = strewn(rng, rng.random((int(size*size*16), 2))*size, (.010, .018), (.0015, .002), size)
    col = mix(col, np.array([.17, .145, .115], np.float32), np.clip(grit, 0, 1)*.7); col = mix(col, (.045, .055, .025), dark*.8); h = h+soft(grit, .8)*.0016
    rough = .52+.05*grain-.26*worn+.25*grit; return publish("noel_road", np.clip(col, 0, 1), .70, slope(h, size), h, np.clip(rough, .18, .95), shade(h, 6, .012), size, "synthetic")


def band_at(x, p, size): return x[int(p[1]/size*N) % N, int(p[0]/size*N) % N]


def rubble():
    """crumbs and slabs from the plough, half snowed in"""
    rng, size = np.random.default_rng(23), 2.; big, who = lumps(rng, 420, .020, .120, .62, size); small, w2 = lumps(rng, 4200, .005, .022, .8, size); big, who = crooked(rng, 5., big, who); small = crooked(rng, 2.5, small)
    grain, fine = band(rng, 25, 160, .8), band(rng, 120, 500, .3); h = np.maximum(big, small*.9+.010+.006*band(rng, 4, 16)); drift = soft(h, 26)*.95+.010+.012*band(rng, 2, 9); cover = step(-.010, .016, drift-h) # fallen snow lies in all the gaps
    h = h*(1-cover)+drift*cover+grain*.0011*(1-.4*cover)+fine*.0004
    col = np.array([.83, .855, .89], np.float32)*(1+.09*(who-.5)*(1-cover)+.02*grain)[..., None]; dirt = step(.6, 1.8, band(rng, 6, 60))*(1-cover); col = mix(col, (.46, .43, .38), dirt*.18)
    return publish("noel_rubble", np.clip(col, 0, 1), .80, slope(h, size), h, np.clip(.80+.03*grain, .6, .95), shade(h, 10, .045), size, "synthetic")


def litter():
    """under the spruces: dents from what dripped and dropped, needles, bits of twig, scales of cones"""
    rng, size = np.random.default_rng(37), 2.2; px = size/N; dents = np.zeros((N, N), np.float32)
    for r in rng.uniform(.007, .030, 260):
        k = int(r/px*2.)+2; y, x = np.mgrid[-k:k+1, -k:k+1].astype(np.float32)*px; a = rng.random()*6.28; u, v = np.cos(a)*x+np.sin(a)*y, (np.cos(a)*y-np.sin(a)*x)*rng.uniform(1.1, 2.); d = np.hypot(u, v)/r; i, j = rng.integers(0, N, 2)
        dents[(np.arange(i-k, i+k+1) % N)[:, None], np.arange(j-k, j+k+1) % N] -= np.exp(-d**3)*.38*r
    drops, _ = lumps(rng, 150, .006, .030, .6, size); dents, drops = crooked(rng, 4.5, dents, drops); grain = band(rng, 25, 160, .8); h = band(rng, 2, 10)*.0065+dents+soft(drops, 1.5)*.8+grain*.0009+band(rng, 120, 500, .3)*.0003
    crowd = band(rng, 3, 14)+.3*band(rng, 20, 60); p = rng.random((9000, 2))*size; near = [q for q in p if rng.random() < .10+.90*step(.0, 1.5, band_at(crowd, q, size))]
    needles, twigs, scales = strewn(rng, near, (.010, .019), (.0014, .0024), size, .10), strewn(rng, [q for q in rng.random((170, 2))*size if band_at(crowd, q, size) > -.2], (.02, .08), (.002, .004), size, .16), strewn(rng, [q for q in rng.random((900, 2))*size if band_at(crowd, q, size) > .5], (.004, .008), (.005, .008), size)
    col = np.array([.82, .85, .89], np.float32)*(1+.02*grain)[..., None]; dust = step(.4, 2.2, crowd); col = mix(col, (.42, .38, .30), dust*.18)
    col = mix(col, np.dstack([.105+.02*grain, .085+.012*grain, .035+0*grain]), needles*.85); col = mix(col, (.085, .060, .042), twigs*.9); col = mix(col, (.15, .088, .050), scales*.8); h = h+soft(twigs, 1)*.0035+soft(scales, 1)*.003+needles*.0009
    return publish("noel_litter", np.clip(col, 0, 1), .66, slope(h, size), h, np.clip(.84+.02*grain, .6, .97), shade(h, 9, .022), size, "synthetic")


def fresh():
    """what fell tonight: soft swells, here and there a clump that slid from a bough, and the grain of the flakes"""
    rng, size = np.random.default_rng(53), 2.; clumps, _ = lumps(rng, 90, .008, .045, .55, size); clumps = soft(crooked(rng, 5., clumps), 3.); swell = band(rng, 1, 6); grain = band(rng, 20, 110, .9); fine = band(rng, 120, 500, .2)
    h = swell*.011+band(rng, 5, 24)*.0022+clumps*.85+grain*.00085+fine*.0004; col = np.array([.845, .862, .885], np.float32)*(1+.012*grain+.014*fine)[..., None]
    return publish("noel_fresh", np.clip(col, 0, 1), .86, slope(h, size), h, np.clip(.86+.02*fine, .6, .97), shade(h, 12, .035), size, "synthetic")


def main():
    entries = {"noel_road": road(), "noel_rubble": rubble(), "noel_litter": litter(), "noel_fresh": fresh()}; path = OUT/"ground.json"; path.write_text(json.dumps({**json.loads(path.read_text()), **entries}, indent=2)+"\n")


if __name__ == "__main__": main()
