import argparse
from io import BytesIO
from collections import Counter
import json
import math
import os
from pathlib import Path
import struct

from PIL import Image, JpegImagePlugin

OUT=Path(os.environ.get("CORRAN_OUTPUT",Path(__file__).resolve().parent/"out")).resolve()
NODES={
    "body","bonnet","bootlid","door_FL","door_FR","door_RL","door_RR","bumper_F","bumper_R",
    "wing","mirror_L","mirror_R","glass","lamps","lamps_glass","interior","steering_wheel",
    "wheel_FL","wheel_FR","wheel_RL","wheel_RR","caliper_FL","caliper_FR","caliper_RL","caliper_RR",
    "wiper_L","wiper_R","hands","needle_rpm","needle_speed","flap_FL","flap_FR","flap_RL","flap_RR","crew_driver","crew_codriver","underbody",
}
MATERIALS={
    "paint","trim","metal_bright","metal_dark","rim","tyre","disc","caliper","glass","lamp_glass",
    "mirror","lamp_reflector","lamp_head","lamp_drive","lamp_tail","lamp_brake","lamp_reverse",
    "lamp_indicator","interior","dash","fabric","suede","harness","cage","suit","helmet","visor",
    "mesh","plate","flap","underbody",
}
VIEWS=("front34","side","rear34","front","rear","top34","wheel_close","headlamp_close",
       "tail_close","cockpit","interior_side","low_front_gravel","zebra","clay","chase")
GLOW={"lamp_head","lamp_drive","lamp_tail","lamp_brake","lamp_reverse","lamp_indicator"}
COMPONENT={5121:"B",5123:"H",5125:"I",5126:"f"}
COMPONENTS={"SCALAR":1,"VEC2":2,"VEC3":3,"VEC4":4}

class GLB:
    def __init__(self,path):
        self.path=path
        data=path.read_bytes()
        magic,version,total=struct.unpack_from("<4sII",data)
        assert (magic,version,total)==(b"glTF",2,len(data)),path
        length,kind=struct.unpack_from("<I4s",data,12)
        assert kind==b"JSON",path
        self.doc=json.loads(data[20:20+length])
        size,kind=struct.unpack_from("<I4s",data,20+length)
        assert kind==b"BIN\0" and 28+length+size==len(data),path
        self.bin=memoryview(data)[28+length:]
        self.nodes={n["name"]:n for n in self.doc["nodes"]}

    def get(self,index):
        a=self.doc["accessors"][index]
        view=self.doc["bufferViews"][a["bufferView"]]
        shape=struct.Struct("<"+COMPONENT[a["componentType"]]*COMPONENTS[a["type"]])
        stride=view.get("byteStride",shape.size)
        offset=view.get("byteOffset",0)+a.get("byteOffset",0)
        return [shape.unpack_from(self.bin,offset+i*stride) for i in range(a["count"])]

    def primitive(self,node):
        return self.doc["meshes"][node["mesh"]]["primitives"]

    def mat(self,p):
        return self.doc["materials"][p["material"]]["name"]

    def check(self,limit):
        proxy=self.path.stem=="car_proxy"
        assert set(self.nodes)==({"car_proxy"} if proxy else NODES),self.path
        if not proxy:
            assert {m["name"] for m in self.doc["materials"]}==MATERIALS,self.path
            paint=next(m for m in self.doc["materials"] if m["name"]=="paint")
            tex=paint["pbrMetallicRoughness"]["baseColorTexture"]["index"]
            image_index=self.doc["textures"][tex]["source"]
            view_index=self.doc["images"][image_index]["bufferView"]
            view=self.doc["bufferViews"][view_index]
            offset=view.get("byteOffset",0)
            expected={"car":2048,"car_lod1":1024,"car_lod2":512}[self.path.stem]
            with Image.open(BytesIO(self.bin[offset:offset+view["byteLength"]])) as preview:
                assert preview.size==(expected,expected),(self.path,preview.size)
                assert max(hi-lo for lo,hi in preview.convert("RGB").getextrema())>64,self.path
        triangles=0
        for name,node in self.nodes.items():
            assert "mesh" in node and len(self.primitive(node))>0,name
            for p in self.primitive(node):
                attr=p["attributes"]
                assert {"POSITION","NORMAL","COLOR_0"}<=set(attr),(self.path,name,self.mat(p))
                if not proxy and self.mat(p) in {"paint","tyre","interior","dash","fabric","suit","plate"}:
                    assert "TEXCOORD_0" in attr,(name,self.mat(p))
                assert p.get("mode",4)==4
                count=self.doc["accessors"][p["indices"]]["count"]
                assert count%3==0
                triangles+=count//3
        assert triangles<=limit,(self.path,triangles,limit)
        if not proxy:
            for axle,glz in (("F",-1.275),("R",1.275)):
                for side,x in (("L",-.765),("R",.765)):
                    for prefix in ("wheel","caliper"):
                        n=self.nodes[f"{prefix}_{axle}{side}"]
                        assert math.dist(n["translation"],(x,.325,glz))<.0001,n
                        assert "rotation" not in n,n
            steer=self.nodes["steering_wheel"]
            x,y,z,w=steer["rotation"]
            local_z=(2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y))
            assert math.dist(local_z,(-.018,.38,.925))<.012,local_z
            assert set(self.mat(p) for p in self.primitive(self.nodes["lamps"]))>=GLOW
            for prop in ("translation","rotation"):
                assert math.dist(self.nodes["hands"][prop],steer[prop])<.0001,prop
            for needle in ("needle_rpm","needle_speed"):
                x,y,z,w=self.nodes[needle]["rotation"]
                local_z=(2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y))
                assert math.dist(local_z,(0,.159,.987))<.012,needle
        else:
            self.check_closed()
        print(f"{self.path.name}: {triangles:,} triangles, {len(self.nodes)} nodes")
        return triangles

    def check_closed(self):
        edges=Counter()
        for p in self.primitive(self.nodes["car_proxy"]):
            xyz=[tuple(round(v,6) for v in pos) for pos in self.get(p["attributes"]["POSITION"])]
            indices=[i for (i,) in self.get(p["indices"])]
            for j in range(0,len(indices),3):
                a,b,c=(xyz[i] for i in indices[j:j+3])
                assert a!=b and a!=c and b!=c
                edges.update(tuple(sorted((x,y))) for x,y in ((a,b),(b,c),(c,a)))
        assert all(n==2 for n in edges.values()),Counter(edges.values())

    def check_number_geometry(self,positions):
        for slot,part in zip(positions,("door_FL","door_FR","body"),strict=True):
            candidates=[]
            for primitive in self.primitive(self.nodes[part]):
                if self.mat(primitive)!="paint":
                    continue
                uvs=self.get(primitive["attributes"]["TEXCOORD_0"])
                indices=[i for (i,) in self.get(primitive["indices"])]
                candidates.extend(tuple(uvs[i] for i in indices[j:j+3]) for j in range(0,len(indices),3))
            for shift_u,shift_v in ((0,0),(-.48,-.48),(-.48,.48),(.48,-.48),(.48,.48)):
                u=slot["u"]+shift_u*slot["width"]
                v=slot["v"]+shift_v*slot["height"]
                covered=False
                for (a,b),(c,d),(e,f) in candidates:
                    x,y=c-a,d-b
                    z,w=e-a,f-b
                    det=x*w-y*z
                    if abs(det)<1e-12:
                        continue
                    t=((u-a)*w-(v-b)*z)/det
                    q=(x*(v-b)-y*(u-a))/det
                    if min(t,q,1-t-q)>=-1e-5:
                        covered=True
                        break
                assert covered,(part,u,v)
        print("Race numbers: all three fields lie on their intended painted panels")

    def check_atlas(self):
        resolution=1024
        grid=bytearray(resolution**2)
        hits=0
        for node in self.nodes.values():
            for p in self.primitive(node):
                if self.mat(p)!="paint":
                    continue
                uvs=[(u*resolution,v*resolution) for u,v in self.get(p["attributes"]["TEXCOORD_0"])]
                index=[i for (i,) in self.get(p["indices"])]
                assert all(0<=u<=resolution and 0<=v<=resolution for u,v in uvs),node["name"]
                for i in range(0,len(index),3):
                    (x,y),(b0,b1),(c0,c1)=(uvs[k] for k in index[i:i+3])
                    dx,dy=b0-x,b1-y
                    ex,ey=c0-x,c1-y
                    det=dx*ey-dy*ex
                    if abs(det)<1e-9:
                        continue
                    for ty in range(math.floor(min(y,b1,c1)),math.ceil(max(y,b1,c1))):
                        for tx in range(math.floor(min(x,b0,c0)),math.ceil(max(x,b0,c0))):
                            xp,yp=tx+.5-x,ty+.5-y
                            s=(xp*ey-yp*ex)/det
                            t=(dx*yp-dy*xp)/det
                            if min(s,t,1-s-t)>1e-5:
                                offset=ty*resolution+tx
                                hits+=bool(grid[offset])
                                grid[offset]=1
        assert hits==0,f"{hits} overlapping interior samples in the paint atlas"
        print("Paint atlas: zero overlapping interior samples at 1024²")

def images(verify_renders):
    for n in ("livery_mask.png","livery_decals.webp"):
        with Image.open(OUT/"tex"/n) as im:
            assert im.size==(4096,4096) and im.mode==("RGB" if n.endswith("png") else "RGBA"),n
    for kind in ("tyre","interior","dash","fabric","suit","plate"):
        for suffix in (("col",) if kind=="plate" else ("col","nrm","rough")):
            with Image.open(OUT/f"tex/{kind}_{suffix}.jpg") as im:
                assert im.size in ((1024,1024),(2048,2048))
    meta=json.loads((OUT/"tex/materials.json").read_text())
    needle_meta=meta.pop("needles")
    assert set(needle_meta)=={"needle_rpm","needle_speed"}
    for needle in needle_meta.values():
        assert needle["zero"]==0 and math.isclose(needle["full_scale"],-1.5*math.pi)
    assert set(meta)==MATERIALS
    for entry in meta.values():
        assert all((OUT/"tex"/p).is_file() for p in entry["textures"].values())
    paint_normal=OUT/"tex/paint_nrm.jpg"
    if paint_normal.exists():
        with Image.open(paint_normal) as im:
            assert im.size==(2048,2048) and JpegImagePlugin.get_sampling(im)==0
    positions=json.loads((OUT/"tex/number.json").read_text())
    assert len(positions)==3 and all(set(p)=={"u","v","width","height","angle","color"} for p in positions)
    for p in positions:
        assert 0<p["u"]-p["width"]/2<p["u"]+p["width"]/2<1
        assert 0<p["v"]-p["height"]/2<p["v"]+p["height"]/2<1
        assert all(0<=c<=1 for c in p["color"])
    with Image.open(OUT/"tex/digits.png") as digits:
        assert digits.size==(2048,256) and digits.mode=="RGBA"
        for digit in range(10):
            x0=round(digit*digits.width/10)
            x1=round((digit+1)*digits.width/10)
            assert digits.crop((x0,0,x1,256)).getchannel("A").getbbox()
    if verify_renders:
        for i,name in enumerate(VIEWS,1):
            path=OUT/f"renders/{i:02}_{name}.png"
            with Image.open(path) as im:
                assert im.size==(1920,1080) and im.format=="PNG",path
                im.verify()
        print(f"Proof renders: {len(VIEWS)} valid 1920 × 1080 PNGs")

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("--no-renders",action="store_true")
    cfg=ap.parse_args()
    for file,limit in (("car.glb",260000),("car_lod1.glb",70000),("car_lod2.glb",14000),("car_proxy.glb",600)):
        glb=GLB(OUT/file)
        glb.check(limit)
        if file=="car.glb":
            glb.check_atlas()
            glb.check_number_geometry(json.loads((OUT/"tex/number.json").read_text()))
    images(not cfg.no_renders)

