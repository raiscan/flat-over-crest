"""Writes the plain kind of GLB the game reads (src/gfx/glb.ts): nodes lod0..lod2, each with position, normal, uv and colour (red = how open to the sky; or the paint of a thing beside the road, src/gfx/props/material.ts)."""
import json
import struct

import numpy as np


class Mesh:
    def __init__(self):
        self.p, self.n, self.uv, self.c, self.i, self.count = [], [], [], [], [], 0

    def add(self, p, n, uv, shade, index, paint=None):
        p = np.asarray(p, np.float32).reshape(-1, 3)
        self.p.append(p)
        self.n.append(np.broadcast_to(np.asarray(n, np.float32), p.shape))
        self.uv.append(np.asarray(uv, np.float32).reshape(-1, 2))
        c = np.zeros((len(p), 4), np.float32)
        c[:, 0], c[:, 3] = shade, 1
        self.c.append(c if paint is None else np.broadcast_to(np.asarray(paint, np.float32)/255, c.shape))
        self.i.append(np.asarray(index, np.uint32).ravel()+self.count)
        self.count += len(p)

    def polygon(self, p, uv, shade=1., n=None, paint=None):
        """a flat fan, anticlockwise seen from its front"""
        p = np.asarray(p, float)
        if n is None:
            n = np.zeros(3)
            for a in range(1, len(p)-1):
                n = n+np.cross(p[a]-p[0], p[a+1]-p[0])
            n = n/max(np.linalg.norm(n), 1e-9)
        self.add(p, n, uv, shade, [(0, a, a+1) for a in range(1, len(p)-1)], paint)

    @property
    def triangles(self):
        return sum(map(len, self.i))//3


def write(path, lods, names=('lod0', 'lod1', 'lod2')):
    blob, views, access, meshes = b'', [], [], []

    def put(a, kind, comp, **more):
        nonlocal blob
        blob += b'\0'*(-len(blob) % 4)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes})
        blob += a.tobytes()
        access.append({'bufferView': len(views)-1, 'componentType': comp, 'count': len(a), 'type': kind, **more})
        return len(access)-1

    for m in lods:
        p = np.concatenate(m.p).astype('<f4')
        n = np.concatenate(m.n).astype('<f4')
        c = np.clip(np.rint(np.concatenate(m.c)*255), 0, 255).astype(np.uint8)
        idx = np.concatenate(m.i)
        idx, comp = (idx.astype('<u2'), 5123) if len(p) < 65536 else (idx.astype('<u4'), 5125)
        meshes.append({'primitives': [{'attributes': {
            'POSITION': put(p, 'VEC3', 5126, min=p.min(0).tolist(), max=p.max(0).tolist()), 'NORMAL': put(n, 'VEC3', 5126),
            'TEXCOORD_0': put(np.concatenate(m.uv).astype('<f4'), 'VEC2', 5126), 'COLOR_0': put(c, 'VEC4', 5121, normalized=True)},
            'indices': put(idx, 'SCALAR', comp)}]})
    doc = {'asset': {'version': '2.0', 'generator': 'art/lava/glb.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(lods)))}],
           'nodes': [{'mesh': i, 'name': names[i]} for i in range(len(lods))], 'meshes': meshes, 'accessors': access, 'bufferViews': views}
    blob += b'\0'*(-len(blob) % 4)
    doc['buffers'] = [{'byteLength': len(blob)}]
    head = json.dumps(doc, separators=(',', ':')).encode()
    head += b' '*(-len(head) % 4)
    path.write_bytes(struct.pack('<4sII', b'glTF', 2, 28+len(head)+len(blob))+struct.pack('<I4s', len(head), b'JSON')+head+struct.pack('<I4s', len(blob), b'BIN\0')+blob)
