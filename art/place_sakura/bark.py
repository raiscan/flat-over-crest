"""Bark and bamboo skins from CC0 scans:  cache/ground/venv/bin/python -I art/place_sakura/bark.py FOLDER_WITH_SCANS"""
import sys
import cv2
import numpy as np
cv2.setNumThreads(1)
SRC, OUT = sys.argv[1], 'assets/plants/tex/'; FULL = [cv2.IMWRITE_JPEG_QUALITY, 86, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]
def read(name, key, size, flag=cv2.IMREAD_COLOR):
    from pathlib import Path
    return cv2.resize(cv2.imread(str(next(Path(SRC, name).glob(key + '.*'))), flag), size, interpolation=cv2.INTER_AREA).astype(np.float32) / 255
def save(name, col, nrm, rough, ao):
    from PIL import Image
    b = lambda x: np.clip(x * 255 + .5, 0, 255).astype(np.uint8); Image.fromarray(b(col)[..., ::-1]).save(OUT + name + '_col.webp', quality=80, method=6); cv2.imwrite(OUT + name + '_nrm.jpg', b(nrm), FULL); h = lambda x: cv2.resize(x, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA); cv2.imwrite(OUT + name + '_mat.jpg', b(np.dstack([h(ao), np.zeros_like(h(ao)), h(rough)])), FULL); print(name, (col ** 2.2).mean((0, 1))[::-1].round(3))
def scan(name, source, size, tint, moss=0.):
    col = read(source, 'col', size) ** 2.2; ao = read(source, 'ao', size)[..., 1]; rough = read(source, 'rough', size)[..., 1]; h = read(source, 'height', size)[..., 1]; col = col * np.array(tint[::-1], np.float32)
    if moss: # grey-green lichen on the ridges
        r = np.random.default_rng(5); n = sum(cv2.resize(np.tile(g := r.random((k, k), np.float32), (3, 3)), (size[0] * 3, size[1] * 3), interpolation=cv2.INTER_CUBIC)[size[1]:2 * size[1], size[0]:2 * size[0]] * w for k, w in ((5, .5), (17, .3), (61, .2))); m = np.clip((n - .56) * 9, 0, 1) * moss; col = col * (1 - m[..., None]) + np.array([.105, .150, .125], np.float32) * (.6 + .8 * h[..., None]) * m[..., None]
    save(name, np.clip(col, 0, 1) ** (1 / 2.2), read(source, 'normal', size), np.clip(rough * .8 + .15, 0, 1), ao)
def culm():
    """four joints of a bamboo pole: smooth green, a pale ring of bloom under each joint, dark scars"""
    W, H = 256, 1024; r = np.random.default_rng(3); y = (np.arange(H) + .5) / H * 4; x = np.arange(W) / W; f = (y % 1)[:, None] * np.ones((1, W)); streak = cv2.GaussianBlur(np.tile(r.random((1, W), np.float32), (H, 3)), (0, 0), 1.5)[:, W:2 * W] - .5; spots = cv2.GaussianBlur(np.tile(r.random((H, W), np.float32), (3, 3)), (0, 0), 7)[H:2 * H, W:2 * W]; spots = (spots - spots.mean()) / spots.std()
    ring = np.exp(-((f - .5) / .012) ** 2); under = np.exp(-np.clip(f - .5, 0, 1) / .10) * (f > .5); lip = np.exp(-((f - .485) / .006) ** 2)
    c = np.array([.150, .235, .060])[None, None] * (1 + .5 * streak[..., None]) * (1 + .10 * spots[..., None]); c = c + (np.array([.40, .46, .36]) - c) * (under * .62)[..., None]; c = c * (1 - .72 * ring[..., None]); c = c + np.array([.30, .30, .16]) * lip[..., None] * .5; dirt = np.clip(spots - 1.1, 0, 1)[..., None]; c = c * (1 - .5 * dirt)
    h = -.6 * ring + .9 * lip; dy = np.gradient(h, axis=0) * 6; n = np.dstack([np.zeros_like(dy), dy, np.ones_like(dy)]); n /= np.linalg.norm(n, axis=-1, keepdims=True); save('bamboo_culm', (np.clip(c, 0, 1) ** (1 / 2.2))[..., ::-1].astype(np.float32), (n * .5 + .5)[..., ::-1].astype(np.float32), (.42 + .3 * ring + .2 * under).astype(np.float32), (1 - .5 * ring).astype(np.float32))
scan('sakura_bark', 'sakura_bark', (512, 1024), (.62, .56, .55), .55); scan('cedar_bark', 'japanese_cedar_bark', (512, 1024), (1.25, .98, .80), .16); culm()
