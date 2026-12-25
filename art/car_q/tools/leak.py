"""blender -b --python tools/leak.py : what the driver sees of painted or outer things without looking through a pane: rays all round from the eye, panes are solid"""
import bpy, math, os
from collections import defaultdict
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'out', 'car.glb'))
for o in list(bpy.data.objects):
    if o.type=='MESH' and o.name.startswith(('hands','crew')): o.hide_viewport=True
dg=bpy.context.evaluated_depsgraph_get(); s=bpy.context.scene; E=Vector((.37,-.12,1.18)); H=defaultdict(int)
for i in range(-560,561):
    for j in range(-260,261):
        y=math.radians(i*.225); p=math.radians(j*.225); d=Vector((math.sin(y)*math.cos(p),math.cos(y)*math.cos(p),math.sin(p))); h,l,n,k,o,m=s.ray_cast(dg,E,d)
        t='free' if not h else o.name+'/'+o.data.materials[o.data.polygons[k].material_index].name
        if h and t.endswith('/paint') and n.dot(d) > 0: continue
        if not h or t.split('/')[1] in ('paint','underbody','mesh','trim') or o.name.startswith(('wheel','caliper','lamps')): H[(t,)+(tuple(round(v,1) for v in l) if h else (round(i*.225/5)*5,round(j*.225/5)*5))]+=1
for k,v in sorted(H.items(),key=lambda q:-q[1])[:40]: print('leak',v,k)
print('leak sum',sum(H.values()))
