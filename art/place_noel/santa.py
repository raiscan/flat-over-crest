"""Father Christmas, standing in his sleigh with one hand up. Coat, beard and hat are our own; the face is the friendly old man's from the crowd
(assets/props/crowd-snow.glb, MakeHuman, CC0; see art/props/SOURCES.md), its part of the picture goes into assets/props/noel.webp."""
import json
import struct
from math import cos, pi, sin, tau
from pathlib import Path
from random import Random

import cv2
import numpy as np

from materials import *

ROOT = Path(__file__).resolve().parents[2]
FUR, FACE, VELVET, YARN, GOLD = 52, 53, 54, 48, 49
RED, WHITE = "a01518", "f0efec"
SKIN_, EYES, GLASSES = 64, 70, 74
SHEET = (320, 480) # wide, high
FACE_AT, EYE_AT = (4, 4), ((232, 4), (232, 96)) # where the face and the two eyes lie on the sheet
STAND = (0, .525, -.5) # on the floor of the sleigh


def person(name):
    """points, normals, places in the picture, colours and triangles of one spectator"""
    d = (ROOT/"assets/props/crowd-snow.glb").read_bytes(); n = struct.unpack("<I", d[12:16])[0]; doc = json.loads(d[20:20+n]); size = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
    def read(i):
        a = doc["accessors"][i]; v = doc["bufferViews"][a["bufferView"]]; t, b = {5126: ("<f4", 4), 5123: ("<u2", 2), 5120: ("i1", 1), 5121: ("u1", 1)}[a["componentType"]]; c = size[a["type"]]
        return np.frombuffer(d, t, v["byteLength"]//b, 28+n+v["byteOffset"]).reshape(-1, v.get("byteStride", c*b)//b)[:, :c]
    p = doc["meshes"][next(q["mesh"] for q in doc["nodes"] if q["name"] == name)]["primitives"][0]; a = p["attributes"]
    return read(a["POSITION"]).astype(float), read(a["NORMAL"])/127, read(a["TEXCOORD_0"])/65535, read(a["COLOR_0"]), read(p["indices"]).reshape(-1, 3).astype(int)


def pieces(tris, count):
    """triangles that hang together"""
    up = list(range(count))
    def top(a):
        while up[a] != a: up[a] = up[up[a]]; a = up[a]
        return a
    for a, b, c in tris: up[top(a)] = top(b); up[top(b)] = top(c)
    out = {}
    for t in tris: out.setdefault(top(t[0]), []).append(t)
    return sorted(out.values(), key=len, reverse=True)


def head(m, lod):
    P, N, U, C, I = person(f"person2/{lod}"); kind = C[I[:, 0], 3]; big = np.array([4096, 2048])
    skin = pieces(I[kind == SKIN_], len(P))[0]; eyes = sorted(pieces(I[kind == EYES], len(P))[:2], key=lambda t: P[np.unique(t), 0].mean()); parts = [(skin, FACE_AT, FACE), *((e, at, FACE) for e, at in zip(eyes, EYE_AT)), (list(I[kind == GLASSES]), None, GOLD)]
    for tris, at, mat in parts:
        used = np.unique(np.array(tris)); new = {int(k): i for i, k in enumerate(used)}; uv = U[used]
        if at:
            lo = np.floor(CHARTS[at][0])
            uv = (uv*big-lo+at)/SHEET
        shade = C[used, 0]/255*.38+.62; x, y, z = P[used].T
        if at == FACE_AT: # cheeks and nose that have been out in the cold
            red = np.exp(-(((np.abs(x)-.050)/.018)**2+((y-1.617)/.016)**2))*.9+np.exp(-((x/.012)**2+((y-1.622)/.012)**2))*(z < -.15)*.7; col = np.stack([shade, shade*(1-.34*red), shade*(1-.30*red)], 1)
        else: col = np.stack([shade]*3, 1) if at else np.tile([.55, .42, .20], (len(used), 1))
        m.poly([tuple(p) for p in P[used]], mat, [tuple(c**(1/2.2)) for c in col], uv=[tuple(q) for q in uv], normals=[tuple(q) for q in N[used]], faces=[tuple(new[int(k)] for k in t) for t in tris])


CHARTS = {}


def charts():
    """which part of the crowd's picture belongs to the face and to each eye, the same for all distances"""
    P, _, U, C, I = person("person2/0"); kind = C[I[:, 0], 3]; big = np.array([4096, 2048])
    skin = pieces(I[kind == SKIN_], len(P))[0]; eyes = sorted(pieces(I[kind == EYES], len(P))[:2], key=lambda t: P[np.unique(t), 0].mean())
    for at, tris in ((FACE_AT, skin), *zip(EYE_AT, eyes)): q = U[np.unique(np.array(tris))]*big; CHARTS[at] = (q.min(0)-2, q.max(0)+3)


def coat(m, rings, sides, seed, folds, noise):
    """rings of (y, z, half width, half depth), from the hem up; the folds grow towards the hem"""
    pts, uv = [], []; top = rings[-1][0]; low = rings[0][0]
    for y, z, w, d in rings:
        hang = max(0., 1-(y-low)/(.95-low))
        for j in range(sides+1):
            t = tau*(j % sides)/sides; f = 1+folds*hang*(sin(t*7+seed+y*1.3)+.6*sin(t*12+2*seed-y*2))+.035*(noise(cos(t)*2.4+seed, y*5, sin(t)*2.4)-.5)
            pts.append((cos(t)*w*f, y, z+sin(t)*d*f)); uv.append((j/sides*4, (top-y)*2))
    m.grid(pts, uv, len(rings), sides, VELVET, RED)


def father(m, lod, pipe, lump, noise):
    """feet at the origin, looking along -Z; the shader waves with what is above the elbow of the raised arm (src/gfx/noel/surface.ts)"""
    rng = Random(5); n = (30, 16, 9)[lod]; k = (9, 6, 4)[lod]
    body = [(.05, 0, .345, .31), (.16, 0, .338, .305), (.42, 0, .315, .29), (.70, -.012, .298, .292), (.88, -.02, .292, .296), (.95, -.02, .284, .286), (1.02, -.024, .298, .302), (1.14, -.026, .302, .300), (1.27, -.018, .290, .262), (1.38, -.008, .268, .212), (1.46, -.004, .215, .165), (1.53, -.004, .135, .130), (1.57, -.006, .105, .112)]
    coat(m, body if lod < 2 else body[::2]+body[-1:], n, 1.7, .030, noise)
    front = lambda y: next((a[1]-a[3]+((b[1]-b[3])-(a[1]-a[3]))*(y-a[0])/(b[0]-a[0]) for a, b in zip(body, body[1:]) if a[0] <= y <= b[0]), -.12)
    def ring(y, z, w, d, r, sides=k, mat=FUR, col=WHITE, tip=0.): count = (22, 14, 8)[lod]; pipe(m, [(w*cos(t), y+tip*sin(t)+.006*sin(t*5+y*9), z+d*sin(t)) for t in [tau*i/count for i in range(count+1)]], r, sides, mat, col, 2.5, False)
    ring(.08, 0, .350, .315, .050); ring(1.535, -.02, .135, .135, .046, tip=.02) # hem and collar
    pipe(m, [(.004*sin(y*20), y, front(y)-.012) for y in [.08+i*1.40/(16, 9, 5)[lod] for i in range((16, 9, 5)[lod]+1)]], .036, k, FUR, WHITE, 2.5) # down the front
    m.surface([(0, .905, -.02, .292, .294), (0, .908, -.02, .304, .306), (0, .990, -.021, .304, .306), (0, .993, -.021, .290, .292)], n, PLAIN, "191614", caps=False)
    if lod < 2:
        z = -.02-.306
        for x, y, w, h in ((-.052, .949, .016, .100), (.052, .949, .016, .100), (0, .993, .120, .016), (0, .905, .120, .016)): m.box(x, y, z-.022, w, h, .016, GOLD, "8f6a26")
        m.box(.012, .949, z-.028, .072, .012, .012, GOLD, "8f6a26")
    # arms: one hand on the edge of the sleigh, one in the air
    def arm(shoulder, elbow, wrist, hand, thumb):
        a, b, c = shoulder, elbow, wrist; mid = lambda p, q, t, o=(0, 0, 0): tuple(p[i]+(q[i]-p[i])*t+o[i] for i in range(3))
        pipe(m, [mid(a, b, -.10), mid(a, b, .15), mid(a, b, .42, (0, -.006, 0)), mid(a, b, .66), mid(a, b, .86, (0, -.010, 0)), b, mid(b, c, .16, (0, .004, 0)), mid(b, c, .38), mid(b, c, .55, (0, -.004, 0)), mid(b, c, .80), c][::(1 if lod < 2 else 2)], ([.098, .112, .101, .096, .101, .092, .098, .087, .090, .084, .080])[::(1 if lod < 2 else 2)], (12, 8, 5)[lod], VELVET, RED, 2)
        w = [mid(b, c, .90), mid(b, c, .93), mid(b, c, 1.10), mid(b, c, 1.13)]; pipe(m, w, [.075, .102, .100, .070], (12, 8, 5)[lod], FUR, WHITE, 2.5)
        lump(m, hand, .066, 7, .10, (11, 8, 5)[lod], (8, 5, 4)[lod], YARN, "2c3a2e", squash=(.86, 1.30, .60) if hand[1] > 1.5 else (.95, .60, 1.25)); pipe(m, thumb, [.026, .025, .016], (6, 5, 3)[lod], YARN, "2c3a2e", 2)
    arm((.225, 1.395, -.01), (.520, 1.330, -.080), (.575, 1.585, -.135), (.588, 1.700, -.155), [(.553, 1.650, -.150), (.515, 1.685, -.165), (.502, 1.725, -.172)])
    arm((-.225, 1.395, -.01), (-.380, 1.130, -.200), (-.270, .905, -.420), (-.235, .853, -.515), [(-.210, .860, -.465), (-.172, .853, -.500), (-.160, .837, -.535)])
    # head
    if lod < 2: head(m, lod)
    else: lump(m, (0, 1.63, -.055), .105, 3, .04, 8, 6, PLAIN, "c08a6c", squash=(.88, 1.05, 1.1))
    hair = lambda path, r, sides=(6, 5, 3)[lod]: pipe(m, path, r, sides, FUR, WHITE, 1.)
    lump(m, (0, 1.625, .000), .105, 9, .10, (14, 9, 6)[lod], (9, 6, 4)[lod], FUR, WHITE, squash=(.99, .86, .72)) # the back of his head
    # beard: a soft body, and locks over it that begin along the jaw and run together on his chest
    lump(m, (0, 1.455, -.165), .098, 4, .10, (14, 9, 6)[lod], (10, 7, 5)[lod], FUR, WHITE, squash=(.92, 1.10, .62)); lump(m, (0, 1.345, -.225), .085, 6, .12, (12, 8, 5)[lod], (9, 6, 4)[lod], FUR, WHITE, squash=(.95, 1.35, .62))
    for layer in range((3, 2, 1)[lod]):
        count = ((15, 13, 9), (9, 7), (7,))[lod][layer]
        for i in range(count):
            a = (2*(i+.5)/count-1)*(1.45, 1.25, .95)[layer]; e = abs(a)/1.45; j = rng.uniform(-1, 1); x, z = .086*sin(a), -.047-.095*cos(a); y = (1.528, 1.538, 1.548)[layer]+.095*e**1.7; reach = (1.225, 1.265, 1.33)[layer]+.10*e+.018*j; out = .012*layer
            hair([(x*.96, y, z+.012), (x*1.10+.006*j, y-.045, z-.022-out), (x*1.02+.010*j, 1.415+.045*e, -.205+.045*e-out), (x*.80+.014*j, 1.335+.05*e, -.262+.045*e-out), (x*.52+.020*j, reach, -.292+.04*e-out*.6)], [.013, .024, .026, .021, .003])
    for s in (-1, 1): # moustache, brows, and what looks out from under the hat
        for q in range((3, 2, 1)[lod]): o = q*.008; hair([(s*.005, 1.606-o, -.158-.002*q), (s*.030, 1.603-o, -.166), (s*.060, 1.583-o*1.3, -.152), (s*(.090+.006*q), 1.572-o*.4, -.122), (s*(.108-.008*q), 1.588+.004*q, -.104)], [.007, .013, .0135, .009, .002])
        if lod < 2:
            hair([(s*.013, 1.674, -.150), (s*.031, 1.684, -.150), (s*.050, 1.678, -.137), (s*.062, 1.667, -.120)], [.004, .0085, .008, .003])
            for q in range((4, 2)[lod]): t = q/3; hair([(s*(.090-.002*q), 1.695, -.075+.055*t*2), (s*(.101+.004*q), 1.640, -.066+.055*t*2), (s*(.098+.005*q), 1.575, -.060+.05*t*2), (s*(.080+.008*q), 1.525-.01*q, -.066+.045*t*2)], [.016, .024, .022, .004])
    # hat: the brim of fur, and a tip that has fallen to one side
    pipe(m, [(0, 1.690, -.050), (0, 1.735, -.045), (.004, 1.790, -.032), (.022, 1.845, -.014), (.060, 1.885, .006), (.108, 1.893, .024), (.150, 1.868, .036), (.178, 1.822, .042)], [.124, .122, .112, .094, .076, .058, .043, .030], (18, 11, 7)[lod], VELVET, RED, 2)
    ring(1.712, -.052, .112, .134, .036, tip=-.012); lump(m, (.190, 1.785, .044), .044, 11, .14, (10, 7, 5)[lod], (7, 5, 4)[lod], FUR, WHITE)


def santa(lod, Mesh, pipe, lump, noise):
    if not CHARTS: charts()
    m = Mesh(); father(m, lod, pipe, lump, noise)
    for p, *_ in m.groups.values():
        for i in range(len(p)): p[i] += STAND[i % 3]
    return m


def picture():
    """face and eyes, cut out of the crowd's picture"""
    if not CHARTS: charts()
    whole = cv2.imread(str(ROOT/"assets/props/people.webp"), cv2.IMREAD_COLOR); sheet = np.zeros((SHEET[1], SHEET[0], 3), np.uint8); sheet[:] = whole[60:400, 840:1030].reshape(-1, 3).mean(0)
    for at, (lo, hi) in CHARTS.items(): lo, hi = np.floor(lo).astype(int), np.ceil(hi).astype(int); w, h = hi-lo; assert at[0]+w <= SHEET[0] and at[1]+h <= SHEET[1]; sheet[at[1]:at[1]+h, at[0]:at[0]+w] = whole[lo[1]:hi[1], lo[0]:hi[0]]
    path = ROOT/"assets/props/noel.webp"; assert cv2.imwrite(str(path), sheet, [cv2.IMWRITE_WEBP_QUALITY, 88]); print("noel.webp", path.stat().st_size//1024, "KB")
