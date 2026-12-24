"""Preserve scanned UVs while decimating each woody ground prop."""
import json
from pathlib import Path
import sys
import bpy
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
from build import ROOT, CACHE, LIMIT, catalogue


def reduce(spec):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    path=next((CACHE/spec.scan).glob("*.gltf"))
    bpy.ops.import_scene.gltf(filepath=str(path))
    objects=sorted((o for o in bpy.context.scene.objects if o.type=="MESH"),key=lambda obj:obj.name)
    obj=objects[int(spec.name.endswith("_02"))] if spec.scan=="dry_branches_medium_01" else objects[0]
    matrix=obj.matrix_world
    coords=[matrix@v.co for v in obj.data.vertices]
    lo=[min(p[i] for p in coords) for i in range(3)]
    hi=[max(p[i] for p in coords) for i in range(3)]
    pivot=Vector(((lo[0]+hi[0])*.5,(lo[1]+hi[1])*.5,lo[2]+.018))
    scale=Vector((1,1,1))
    if spec.kind=="log":
        scale=Vector((1.25,1.58,1.50) if spec.name.endswith("_01") else (.99,1.93,1.17))
    if spec.name=="dead_branch_02":
        scale=Vector((.91,.89,.79))
    base=obj.data
    for lod,limit in enumerate(LIMIT[spec.kind]):
        work=bpy.data.objects.new("lod_mesh",base.copy())
        bpy.context.scene.collection.objects.link(work)
        work.matrix_world=matrix.copy()
        bpy.context.view_layer.objects.active=work
        for o in list(bpy.context.selected_objects): o.select_set(False)
        work.select_set(True)
        base.calc_loop_triangles()
        mod=work.modifiers.new("Surface reduction","DECIMATE")
        mod.ratio=min(1,(limit-12)/len(base.loop_triangles))
        mod.use_collapse_triangulate=True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        data=work.data
        for p in data.polygons: p.use_smooth=True
        data.calc_loop_triangles()
        if len(data.loop_triangles)>limit:
            # Loose sub-pixel islands can outnumber the lowest triangle budget.
            # Keep the largest faces, so the main silhouette survives the trim.
            triangles=sorted(
                data.loop_triangles,
                key=lambda tri: (data.polygons[tri.polygon_index].area, -tri.index),
                reverse=True,
            )[:limit]
        else:
            triangles=data.loop_triangles
        uv=data.uv_layers.active.data
        positions,normals,uvs,ao,faces=[],[],[],[],[]
        lookup={}
        for tri in triangles:
            for i in tri.loops:
                v=data.vertices[data.loops[i].vertex_index]
                p=(matrix@v.co)-pivot
                p=tuple(x*s for x,s in zip(p,scale))
                n=matrix.to_3x3()@data.corner_normals[i].vector
                n=Vector(tuple(x/s for x,s in zip(n,scale))).normalized()
                t=uv[i].uv
                key=tuple(round(x,6) for x in (*p,*n,*t))
                index=lookup.get(key)
                if index is None:
                    index=len(positions)
                    lookup[key]=index
                    positions.append(p); normals.append(tuple(n)); uvs.append(tuple(t))
                    ao.append(round(min(.98,max(.65,.74+p[2]*.54+n[2]*.08)),3))
                faces.append(index)
        dest=CACHE/"decimated"/f"{spec.name}.{lod}.json"
        dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_text(json.dumps({"p":positions,"n":normals,"uv":uvs,"ao":ao,"f":faces},separators=(",",":")))
        print(spec.name,lod,len(faces)//3,flush=True)
        bpy.data.objects.remove(work,do_unlink=True)

if __name__=="__main__":
    for plant in catalogue():
        if plant.scan:
            reduce(plant)
