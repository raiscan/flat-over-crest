"""Reduce the original Poly Haven trunk form for the hero tree meshes."""
import json
from pathlib import Path
from statistics import median

import bpy
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]
CACHE=ROOT/"cache/plants"


def reduce(source):
    id="fir_tree_01"
    path=next((CACHE/id).glob("*.blend"))
    name=f"{id}_trunk_{source}"
    with bpy.data.libraries.load(str(path.resolve())) as (available,selection):
        selection.objects=[name]
    original=selection.objects[0]
    verts=[v.co.copy() for v in original.data.vertices]
    bottom=min(v.z for v in verts)
    top=max(v.z for v in verts)
    height=top-bottom
    bands=80
    centres=[]
    for i in range(bands+1):
        z=bottom+i/bands*height
        points=[(v.x,v.y) for v in verts if abs(v.z-z)<height/bands*.85]
        if not points:
            pts=sorted(verts,key=lambda v:abs(v.z-z))[:12]
            points=[(v.x,v.y) for v in pts]
        xs,ys=zip(*points)
        centres.append((median(xs),median(ys)))
    at_source_m=round((1-bottom)/height*bands)
    ax,ay=centres[at_source_m]
    radii=[((v.x-ax)**2+(v.y-ay)**2)**.5 for v in verts if .82<v.z<1.18]
    radius=median(radii)
    out=CACHE/"trunk_forms"
    out.mkdir(exist_ok=True)
    for lod,cap in enumerate((1790,535,166)):
        obj=bpy.data.objects.new(f"form{lod}",original.data.copy())
        bpy.context.scene.collection.objects.link(obj)
        bpy.context.view_layer.objects.active=obj
        obj.select_set(True)
        mod=obj.modifiers.new("Reduce scan form","DECIMATE")
        obj.data.calc_loop_triangles()
        mod.ratio=(cap-8)/len(obj.data.loop_triangles)
        mod.use_collapse_triangulate=True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        data=obj.data
        for p in data.polygons:
            p.use_smooth=True
        data.calc_loop_triangles()
        payload={
            "source":name,"bottom":bottom,"height":height,"radius":radius,"centres":centres,
            "vertices":[tuple(v.co) for v in data.vertices],
            "normals":[tuple(v.normal) for v in data.vertices],
            "faces":[tuple(f.vertices) for f in data.loop_triangles],
        }
        result=out/f"{source}.{lod}.json"
        result.write_text(json.dumps(payload,separators=(",",":")))
        print(name,lod,len(data.loop_triangles),flush=True)
        bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.objects.remove(original,do_unlink=True)


if __name__=="__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for source in "abc":
        reduce(source)
