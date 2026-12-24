import array
import math
from pathlib import Path

import bmesh
import bpy
from mathutils.kdtree import KDTree

# Budgets are allocated by the distance at which details remain visible.
BUDGETS={
    "body":(9870,1940), "bonnet":(2750,480), "bootlid":(1600,330),
    "bumper_F":(3100,520), "bumper_R":(1720,322), "door":(2000,365),
    "glass":(2250,570), "mirror":(880,160), "wing":(1180,330),
    "wheel":(3550,814), "caliper":(960,107), "flap":(335,83),
    "lamps":(3260,430), "lamps_glass":(1150,377), "wiper":(270,100),
    "interior":(5760,790), "steering_wheel":(800,202), "crew":(2090,361),
    "underbody":(1680,338),"hands":(1120,280),"needle_rpm":(128,42),"needle_speed":(128,42),
}

def triangles(me):
    me.calc_loop_triangles()
    return len(me.loop_triangles)

def budget(name,index):
    return BUDGETS[name if name in BUDGETS else name.split("_")[0]][index]

def build(a,built):
    original={name:obj.data for name,obj in built.items()}
    for index in (0,1):
        temporary=[]
        for name,obj in built.items():
            me=original[name]
            count=triangles(me)
            limit=budget(name,index)
            if count<=limit:
                continue
            if name=="lamps" and index==1:
                result=coarse_lamps(a,me)
            else:
                bpy.context.view_layer.objects.active=obj
                mod=obj.modifiers.new("Level of detail","DECIMATE")
                mod.ratio=limit/count*.987
                mod.use_collapse_triangulate=True
                deps=bpy.context.evaluated_depsgraph_get()
                obj_eval=obj.evaluated_get(deps)
                result=bpy.data.meshes.new_from_object(obj_eval,preserve_all_data_layers=True,depsgraph=deps)
                obj.modifiers.remove(mod)
            result.validate(verbose=False,clean_customdata=False)
            obj.data=result
            temporary.append(result)
        total=sum(triangles(obj.data) for obj in built.values())
        print("LOD",index+1,total)
        if total>[70000,14000][index]:
            raise RuntimeError(f"LOD{index+1} exceeds budget: {total}")
        resized=resize_fallback_maps(a,index)
        try:
            a.export(a.OUT/f"car_lod{index+1}.glb")
        finally:
            for node,original_image,scaled in resized:
                node.image=original_image
                bpy.data.images.remove(scaled)
        for name,obj in built.items():
            obj.data=original[name]
        for data in temporary:
            bpy.data.meshes.remove(data)
    for obj in built.values():
        bpy.data.objects.remove(obj,do_unlink=True)
    proxy(a)
    a.export(a.OUT/"car_proxy.glb")

def resize_fallback_maps(a,index):
    """Embed smaller fallback maps in the distance files."""
    directory=a.ROOT.parents[1]/"cache/car_b"/f"{a.PACKAGE.name}-lod{index+1}-maps"
    changes=[]
    for name in a.SPECS:
        material=bpy.data.materials[name]
        for node in material.node_tree.nodes:
            if node.type!="TEX_IMAGE" or not node.image:
                continue
            original=node.image
            path=directory/Path(original.filepath).name
            if not path.is_file():
                continue
            scaled=bpy.data.images.load(str(path),check_existing=False)
            scaled.colorspace_settings.name=original.colorspace_settings.name
            node.image=scaled
            changes.append((node,original,scaled))
    return changes

def coarse_lamps(a,original):
    """Shape the low-LOD driving pods explicitly so their silhouette survives."""
    key="lamps"
    saved=a.geo.pop(key)
    for x in (-.467,-.156,.156,.467):
        outer=abs(x)>.3
        y=2.173 if outer else 2.177
        z=.575 if outer else .553
        r=.123 if outer else .135
        center=(x,y,z)
        axis=(.082*x,1,.04)
        a.lathe(key,"trim",center,axis,[(-.069,r*.62),(-.028,r*.94),(.052,r),(.057,r*.92)],12)
        a.lathe(key,"lamp_reflector",center,axis,[(-.016,.015),(.017,r*.59),(.052,r*.93)],12)
        a.lathe(key,"lamp_drive",center,axis,[(.015,.014),(.031,.010),(.031,.001)],8)
    for sign in (-1,1):
        def front(u,v):
            x=sign*a.mix(.385,.756,u)
            return x,a.front_plan(x)-.004,a.mix(.683,a.nose_edge_height(x)-.004,v)
        a.sheet(key,"trim",front,5,2,flip=sign>0)
        for low,high,mat in ((.031,.404,"lamp_head"),(.416,.729,"lamp_head"),(.741,.976,"lamp_indicator")):
            def head(u,v):
                x,y,z=front(a.mix(low,high,u),a.mix(.12,.88,v))
                return x,y+.013,z
            a.sheet(key,mat,head,3,2,flip=sign>0)
        def rear(u,v):
            x=sign*a.mix(.254,.760,u)
            return x,a.tail_plan(x)-.003,a.mix(.657,a.tail_edge_height(x)-.004,v)
        a.sheet(key,"trim",rear,6,2,flip=sign<0)
        cells=((.013,.340,.095,.89,"lamp_tail"),(.35,.679,.10,.91,"lamp_brake"),
               (.692,.969,.11,.44,"lamp_reverse"),(.692,.978,.47,.91,"lamp_indicator"))
        for lo,hi,low,high,mat in cells:
            def tail(u,v):
                x,y,z=rear(a.mix(lo,hi,u),a.mix(low,high,v))
                return x,y-.008,z
            a.sheet(key,mat,tail,3,2,flip=sign<0)
    geometry=a.geo.pop(key)
    a.geo[key]=saved
    mesh=bpy.data.meshes.new("lamps_lod2")
    mesh.from_pydata(geometry.vertices,[],[f[0] for f in geometry.faces])
    mesh.update()
    for mat in a.SPECS:
        mesh.materials.append(bpy.data.materials[mat])
    uv=mesh.uv_layers.new(name="UVMap")
    values=[]
    for poly,(_,mat,tex,smoothing) in zip(mesh.polygons,geometry.faces):
        poly.material_index=a.SLOTS[mat]
        poly.use_smooth=smoothing
        values.extend(n for pair in tex for n in pair)
    uv.uv.foreach_set("vector",array.array("f",values))
    tree=KDTree(len(original.vertices))
    for v in original.vertices:
        tree.insert(v.co,v.index)
    tree.balance()
    source=original.color_attributes["COLOR_0"]
    color=mesh.color_attributes.new(name="COLOR_0",type="BYTE_COLOR",domain="POINT")
    for vertex in mesh.vertices:
        _,index,_=tree.find(vertex.co)
        color.data[vertex.index].color=source.data[index].color
    return mesh

def proxy(a):
    # A closed cross-section loft follows the bumper, deck, cabin and tyres.
    # Stations: y, belt half-width, lower edge, belt height, glasshouse width, roof.
    seq=[
        (-2.215,.54,.270,.705,.38,.796),(-2.095,.754,.215,.864,.60,.882),
        (-1.780,.799,.204,.906,.63,.937),(-1.660,.817,.165,.913,.635,.964),
        (-1.427,.86,.057,.922,.61,1.155),(-1.255,.872,.025,.921,.597,1.302),
        (-1.106,.843,.073,.919,.588,1.355),(-.903,.813,.182,.917,.595,1.375),
        (-.476,.815,.189,.917,.593,1.391),(.037,.818,.189,.914,.598,1.383),
        (.366,.820,.181,.913,.589,1.353),(.581,.828,.191,.910,.621,1.185),
        (.847,.838,.183,.908,.686,.982),(1.127,.858,.058,.885,.646,.921),
        (1.275,.873,.020,.875,.642,.918),(1.444,.866,.048,.862,.623,.899),
        (1.731,.812,.228,.838,.603,.866),(1.986,.773,.227,.811,.595,.836),
        (2.134,.581,.274,.757,.526,.793),
    ]
    vs=[]
    for y,w,z,b,g,r in seq:
        ring=[
            (-w*.77,z+.014),(-w*.96,z),(-w,.5*(z+b)),(-w*.969,b),(-g,r-.026),
            (-g*.52,r-.005),(0,r),(g*.52,r-.005),(g,r-.026),(w*.969,b),
            (w,.5*(z+b)),(w*.96,z),(w*.77,z+.014),(0,z+.022)
        ]
        vs.extend((x,y,h) for x,h in ring)
    n=14
    fs=[tuple(range(n)),tuple(reversed(range(len(vs)-n,len(vs))))]
    for j in range(len(seq)-1):
        for i in range(n):
            k=(i+1)%n
            fs.append((j*n+i,(j+1)*n+i,(j+1)*n+k,j*n+k))
    mesh=bpy.data.meshes.new("car_proxy")
    mesh.from_pydata(vs,[],fs)
    mesh.update()
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    co=mesh.color_attributes.new(name="COLOR_0",type="BYTE_COLOR",domain="POINT")
    for item in co.data:
        item.color=(1,.0,.0,1)
    mesh.color_attributes.active_color_index=0
    mesh.materials.append(bpy.data.materials["underbody"])
    obj=bpy.data.objects.new("car_proxy",mesh)
    bpy.context.collection.objects.link(obj)
    assert triangles(mesh)<=600

