"""Validate the actual shipped mesh and shared-texture payloads."""
from collections import Counter
import json
import math
from pathlib import Path
import struct
import sys

from PIL import Image, JpegImagePlugin

from build import ASSETS, FIRST, LIMIT, catalogue


def validate(mode):
    index=json.loads((ASSETS/"plants.json").read_text())
    wanted={p.name for p in catalogue() if mode=="all" or
            (mode=="first" and p.name in FIRST) or mode in p.places}
    plants={p["name"]:p for p in index["variants"]}
    assert wanted <= plants.keys(), sorted(wanted-plants.keys())
    used=set()
    counts=Counter()
    for name,p in plants.items():
        raw=(ASSETS/p["file"]).read_bytes()
        magic,version,size,n,chunk=struct.unpack_from("<4sIII4s",raw)
        assert (magic,version,size,chunk)==(b"glTF",2,len(raw),b"JSON")
        doc=json.loads(raw[20:20+n])
        assert "images" not in doc and "textures" not in doc
        assert [node["name"] for node in doc["nodes"]]==["lod0","lod1","lod2"]
        assert all(not ({"translation","rotation","scale","matrix"} & node.keys()) for node in doc["nodes"])
        assert {m["name"] for m in doc["materials"]}==set(p["materials"])
        assert len(doc["materials"])<=2
        assert p["height"]>0 and p["crownRadius"]>0 and p["spacing"]>0
        for m in doc["materials"]:
            if m["name"]=="leaf":
                assert (m["alphaMode"],m["alphaCutoff"],m["doubleSided"])==("MASK",.5,True)
        for i,node in enumerate(doc["nodes"]):
            triangles=0
            coord_min,coord_max=math.inf,-math.inf
            for q in doc["meshes"][node["mesh"]]["primitives"]:
                assert set(q["attributes"])=={"POSITION","NORMAL","TEXCOORD_0","COLOR_0"}
                a=doc["accessors"]
                pc=a[q["attributes"]["POSITION"]]
                cc=a[q["attributes"]["COLOR_0"]]
                assert cc["componentType"]==5121 and cc["normalized"] and cc["type"]=="VEC4"
                assert all(a[j]["count"]==pc["count"] for j in q["attributes"].values())
                coord_min=min(coord_min,pc["min"][1])
                coord_max=max(coord_max,pc["max"][1])
                triangles+=a[q["indices"]]["count"]//3
            assert triangles==p["triangles"][node["name"]], (name,i,triangles)
            assert 0<triangles<=LIMIT[p["kind"]][i], (name,i,triangles)
            assert abs(coord_max-p["height"])<max(.14,p["height"]*.16), (name,i,coord_max,p["height"])
            assert coord_min<max(.065,p["height"]*.015), (name,i,coord_min)
        for tex in p["materials"].values():
            for channel,file in tex.items():
                path=ASSETS/file
                if path in used:
                    continue
                used.add(path)
                with Image.open(path) as im:
                    assert im.width==im.height and im.width in (1024,2048), (path,im.size)
                    if channel=="color":
                        assert im.format=="WEBP" and im.mode in ("RGBA","RGB"), path
                    else:
                        assert im.format=="JPEG" and JpegImagePlugin.get_sampling(im)==0, path
        counts.update(p["places"])
    folder=sum(p.stat().st_size for p in ASSETS.rglob("*") if p.is_file())
    assert folder<=40_000_000, folder # the sources; what a player downloads is counted by tools/build.ts
    print(f"{len(plants)} GLBs, {len(used)} referenced textures, {folder:,} bytes; place counts {dict(counts)}")


if __name__=="__main__":
    validate(sys.argv[1] if len(sys.argv)>1 else "all")
