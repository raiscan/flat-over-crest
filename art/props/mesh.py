"""Small indexed meshes in game axes (metres, Y up, -Z forward)."""
from array import array
from math import cos, sin, tau, sqrt
from pathlib import Path
from collections import defaultdict
import json
import struct


def rgb(c):
    if isinstance(c, str):
        return tuple(int(c[i:i+2], 16) / 255 for i in (0, 2, 4))
    return c


def unit(v):
    length = sqrt(sum(x*x for x in v)) or 1
    return tuple(x/length for x in v)


def cross(u, v):
    x,y,z = u
    a,b,c = v
    return y*c-z*b, z*a-x*c, x*b-y*a


def sub(a,b):
    return tuple(x-y for x,y in zip(a,b))


class Mesh:
    def __init__(self):
        self.groups = defaultdict(lambda: ([], [], [], [], []))
        self.bone = 0

    def poly(self, points, material, color, *, uv=None, normals=None, faces=None):
        p,n,t,c,ix = self.groups[self.bone]
        at = len(p)//3
        normal = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])))
        for i, point in enumerate(points):
            p.extend(point)
            n.extend(normal if normals is None else normals[i])
            t.extend(uv[i] if uv is not None else ((0,0),(1,0),(1,1),(0,1))[i % 4])
            v = rgb(color[i] if isinstance(color, list) else color)
            c.extend(round(255 * max(0,min(x,1))**2.2) for x in v)
            c.append(material)
        if faces is None:
            faces = ((0,j,j+1) for j in range(1,len(points)-1))
        for face in faces:
            ix.extend(at+j for j in face)

    def box(self, x,y,z, w,h,d, mat, col, *, uv=None, top=None):
        a,b = x-w/2,x+w/2
        e,f = y-h/2,y+h/2
        g,k = z-d/2,z+d/2
        faces = (
            [(a,e,g),(a,f,g),(b,f,g),(b,e,g)],
            [(b,e,k),(b,f,k),(a,f,k),(a,e,k)],
            [(a,e,k),(a,f,k),(a,f,g),(a,e,g)],
            [(b,e,g),(b,f,g),(b,f,k),(b,e,k)],
            [(a,f,g),(a,f,k),(b,f,k),(b,f,g)],
            [(a,e,k),(a,e,g),(b,e,g),(b,e,k)],
        )
        for i,ps in enumerate(faces):
            self.poly(ps, top if i == 4 and top is not None else mat, col, uv=uv)

    def masonry(self, x,y,z, w,h,d, mat, col, *, tile=1.6, length=1):
        """A box built of courses: the picture lies level on every side and keeps its size (metres per repeat).
        length = how long one unit in x becomes in the game, for pieces that are drawn out along a line."""
        a,b = x-w/2,x+w/2
        e,f = y-h/2,y+h/2
        g,k = z-d/2,z+d/2
        for ps in (
            [(a,e,g),(a,f,g),(b,f,g),(b,e,g)],
            [(b,e,k),(b,f,k),(a,f,k),(a,e,k)],
            [(a,e,k),(a,f,k),(a,f,g),(a,e,g)],
            [(b,e,g),(b,f,g),(b,f,k),(b,e,k)],
            [(a,f,g),(a,f,k),(b,f,k),(b,f,g)],
            [(a,e,k),(a,e,g),(b,e,g),(b,e,k)],
        ):
            flat = len({q[1] for q in ps}) == 1
            ends = len({q[0] for q in ps}) == 1
            uv = [((q[2] if ends else q[0]*length)/tile, (q[2] if flat else -q[1])/tile) for q in ps]
            self.poly(ps, mat, col, uv=uv)

    def surface(self, rings, sides, mat, col, *, caps=True, uv_scale=(1,1)):
        """Rings of (x,y,z,half width, half depth), bottom to top."""
        points, uvs, faces = [], [], []
        for row,r in enumerate(rings):
            for k in range(sides+1):
                th = tau*(k%sides)/sides
                points.append((r[0]+r[3]*cos(th),r[1],r[2]+r[4]*sin(th)))
                uvs.append((k/sides*uv_scale[0],(1-row/(len(rings)-1))*uv_scale[1]))
        self.grid(points, uvs, len(rings), sides, mat, col)
        if caps:
            for row, flip in ((0,False),(len(rings)-1,True)):
                start = row*(sides+1)
                ps = points[start:start+sides]
                tx = [(0.5+0.5*cos(tau*k/sides),0.5+0.5*sin(tau*k/sides)) for k in range(sides)]
                self.poly(ps[::-1] if flip else ps,mat,col,uv=tx[::-1] if flip else tx)

    def grid(self, points, uvs, rows, sides, mat, col):
        faces, normals = [], []
        for row in range(rows):
            for k in range(sides+1):
                here = row*(sides+1)+k
                low = max(row-1,0)*(sides+1)+k
                high = min(row+1,rows-1)*(sides+1)+k
                left = row*(sides+1)+(k-1)%sides
                right = row*(sides+1)+(k+1)%sides
                normals.append(unit(cross(sub(points[high],points[low]),sub(points[right],points[left]))))
                if row < rows-1 and k < sides:
                    faces.extend(((here,here+sides+1,here+1),(here+1,here+sides+1,here+sides+2)))
        self.poly(points,mat,col,uv=uvs,normals=normals,faces=faces)

    def ellipsoid(self, x,y,z, rx,ry,rz, mat,col, sides=12, rows=8):
        from math import pi
        rings = []
        for j in range(rows+1):
            angle = pi*(j/rows-.5)*.999
            r = cos(angle)
            rings.append((x,y+ry*sin(angle),z,rx*r,rz*r))
        self.surface(rings,sides,mat,col,caps=False)

    def beam(self, a,b, r1,r2, mat,col, *, sides=8, cap=None, ripples=0, rng=None, closed=True, repeat=1):
        axis = unit(sub(b,a))
        side = unit(cross(axis,(0,0,1) if abs(axis[2]) < .8 else (0,1,0)))
        up = cross(axis,side)
        angles = [tau*j/sides for j in range(sides+1)]
        shape = [1 + (rng.uniform(-ripples,ripples) if ripples else 0) for _ in range(sides)]
        rings, normals = [], []
        for point,r in ((a,r1),(b,r2)):
            ring = []
            for j,th in enumerate(angles):
                rad = tuple(side[i]*cos(th)+up[i]*sin(th) for i in range(3))
                ring.append(tuple(point[i]+r*rad[i]*shape[j%sides] for i in range(3)))
                if point is a:
                    normals.append(rad)
            rings.append(ring)
        uv = [(j/sides, v*repeat) for v in (1,0) for j in range(sides+1)]
        faces = []
        for j in range(sides):
            faces.extend(((j,j+1,j+sides+1),(j+1,j+sides+2,j+sides+1)))
        self.poly(rings[0]+rings[1],mat,col,uv=uv,normals=normals*2,faces=faces)
        if not closed:
            return
        uv = [(0.5+cos(th)*0.48,0.5+sin(th)*0.48) for th in angles[:sides]]
        # the way a cut looks is known; three neighbours on a rippled rim can point the other way, and then the end is a black hole
        self.poly(rings[0][:sides][::-1],mat if cap is None else cap,col,uv=uv[::-1],normals=[tuple(-q for q in axis)]*sides)
        self.poly(rings[1][:sides],mat if cap is None else cap,col,uv=uv,normals=[axis]*sides)

    def patch(self, points, mat, col, uv=((0,1),(0,0),(1,0),(1,1))):
        self.poly(points,mat,col,uv=uv)

    def count(self):
        return sum(len(g[4])//3 for g in self.groups.values())


def save_glb(path, models):
    data = bytearray()
    doc = dict(asset=dict(version="2.0",generator="Flat Over Crest / props"),
               scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],materials=[],
               buffers=[],bufferViews=[],accessors=[])
    doc["extensionsUsed"] = ["KHR_mesh_quantization"]
    doc["extensionsRequired"] = ["KHR_mesh_quantization"]
    crowd = all(name.startswith("person") for name in models)
    for bone in range(12):
        doc["materials"].append({"name":str(bone),"alphaMode":"OPAQUE"})

    def add(values, typecode, component, kind, target, count, *, stride=0, **options):
        data.extend(bytes(-len(data)%4))
        offset = len(data)
        raw = array(typecode,values).tobytes()
        data.extend(raw)
        view = len(doc["bufferViews"])
        doc["bufferViews"].append(dict(buffer=0,byteOffset=offset,byteLength=len(raw),target=target))
        if stride:
            doc["bufferViews"][-1]["byteStride"] = stride
        index = len(doc["accessors"])
        doc["accessors"].append(dict(bufferView=view,componentType=component,count=count,type=kind,**options))
        return index

    for name, model in models.items():
        primitives = []
        for bone,(p,n,t,c,ix) in model.groups.items():
            size = len(p)//3
            pos = add(p,'f',5126,'VEC3',34962,size,
                      min=[min(p[i::3]) for i in range(3)],max=[max(p[i::3]) for i in range(3)])
            packed_normals = (round(n[i*3+j]*127) if j<3 else 0 for i in range(size) for j in range(4))
            normal = add(packed_normals,'b',5120,'VEC3',34962,size,stride=4,normalized=True)
            uv = (add((round(x*65535) for x in t),'H',5123,'VEC2',34962,size,normalized=True) if crowd
                  else add(t,'f',5126,'VEC2',34962,size))
            color = add(c,'B',5121,'VEC4',34962,size,normalized=True)
            index = add(ix,'H',5123,'SCALAR',34963,len(ix))
            primitives.append(dict(attributes=dict(POSITION=pos,NORMAL=normal,TEXCOORD_0=uv,COLOR_0=color),indices=index,material=bone))
        doc["scenes"][0]["nodes"].append(len(doc["nodes"]))
        doc["nodes"].append(dict(name=name,mesh=len(doc["meshes"])))
        doc["meshes"].append(dict(primitives=primitives))
    doc["buffers"].append(dict(byteLength=len(data)))
    chunk = json.dumps(doc,separators=(',',':')).encode()
    chunk += b' ' * (-len(chunk)%4)
    data.extend(bytes(-len(data)%4))
    output = struct.pack('<IIII4s',0x46546c67,2,28+len(chunk)+len(data),len(chunk),b'JSON')
    output += chunk + struct.pack('<I4s',len(data),b'BIN\x00') + data
    path = Path(path)
    pending = path.with_suffix('.pending')
    pending.write_bytes(output)
    pending.replace(path)
