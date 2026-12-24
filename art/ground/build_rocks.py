"""Headless Blender geometry build from the CC0 glTF sources in cache/ground."""
import json
import math
from pathlib import Path
import random
import sys

import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import numpy as np

RAW = Path('cache/ground/raw').resolve()
OUT = Path('assets/rocks').resolve()
LOD_BOULDER = (3000, 800, 160)
LOD_CLIFF = (8000, 2000, 400)
LOD_WALL = (5000, 1200, 200)
ROCKS = {
    'boulder_a': ('rock_moss_set_01', 3, 0.55, ('glen',)),
    'boulder_b': ('rock_moss_set_01', 4, 1.74, ('glen','jarvi')),
    'boulder_c': ('rock_moss_set_01', 0, 2.98, ('glen','jarvi')),
    'boulder_d': ('rock_moss_set_01', 5, 2.15, ('glen',)),
    'boulder_e': ('rock_moss_set_01', 2, 1.18, ('glen','jarvi')),
    'boulder_alpine_01': ('boulder_01', 0, 2.65, ('col','fjell')),
    'boulder_alpine_02': ('rock_07', 0, 1.28, ('col',)),
    'boulder_alpine_03': ('rock_09', 0, 1.83, ('col','fjell')),
    'boulder_ochre_01': ('namaqualand_boulder_02', 0, 1.53, ('terra',)),
    'boulder_ochre_02': ('namaqualand_boulder_03', 0, 2.38, ('terra',)),
    'boulder_ochre_03': ('namaqualand_boulder_05', 0, 0.76, ('terra',)),
    'boulder_ochre_04': ('namaqualand_boulder_06', 0, 2.81, ('terra',)),
    'cliff_grey_01': ('rock_face_01', 0, 10.8, ('col',)),
    'cliff_grey_02': ('rock_face_02', 0, 8.6, ('col',)),
}
MOSS = 'rock_moss_set_01'
PEBBLE = 'namaqualand_stones_01'
TEXNAME = {MOSS: 'mossy_grey', PEBBLE: 'pebbles'}


def positions(mesh):
    xyz = np.empty(len(mesh.vertices)*3, dtype=np.float32)
    mesh.vertices.foreach_get('co', xyz)
    return xyz.reshape(-1,3)


def set_positions(mesh, xyz):
    mesh.vertices.foreach_set('co', np.asarray(xyz, dtype=np.float32).ravel())
    mesh.update()


def discard_loose(mesh):
    used = np.empty(len(mesh.loops), dtype=np.int32)
    mesh.loops.foreach_get('vertex_index', used)
    if np.unique(used).size == len(mesh.vertices):
        return
    bitmap = np.zeros(len(mesh.vertices), dtype=bool)
    bitmap[used] = True
    topology = bmesh.new()
    topology.from_mesh(mesh)
    bmesh.ops.delete(topology,geom=[v for v in topology.verts if not bitmap[v.index]],context='VERTS')
    topology.to_mesh(mesh)
    topology.free()
    mesh.update()


def dims(mesh):
    xyz = positions(mesh)
    return np.ptp(xyz,axis=0)


def plant(mesh, width, turn=0, stretch=(1,1,1), longest=True):
    discard_loose(mesh)
    xyz = positions(mesh)
    if turn:
        xyz = xyz @ np.array(Matrix.Rotation(turn,3,'Z')).T
    xyz *= np.asarray(stretch)
    xyz -= (xyz.min(axis=0) + xyz.max(axis=0)) / 2
    xyz[:,2] -= xyz[:,2].min()
    extent = np.ptp(xyz,axis=0)
    scale = width / (max(extent[:2]) if longest else extent[0])
    set_positions(mesh, xyz*scale)


def import_scan(source):
    if source in scanned:
        return scanned[source]
    before = set(bpy.data.objects)
    weld_on_import = source not in {MOSS, PEBBLE, 'boulder_01', 'rock_07'}
    bpy.ops.import_scene.gltf(filepath=str(RAW/source/(source+'.gltf')),merge_vertices=weld_on_import)
    scans = []
    for obj in sorted(set(bpy.data.objects)-before, key=lambda item: item.name):
        if obj.type == 'MESH':
            mesh = obj.data.copy()
            mesh.transform(obj.matrix_world)
            # Importer UVs are retained throughout simplification.
            mesh.materials.clear()
            if source in {MOSS, PEBBLE, 'boulder_01'}:
                topology = bmesh.new()
                topology.from_mesh(mesh)
                bmesh.ops.remove_doubles(topology, verts=list(topology.verts), dist=0.00002)
                bmesh.ops.dissolve_degenerate(topology, edges=list(topology.edges), dist=0.000002)
                topology.to_mesh(mesh)
                topology.free()
                mesh.validate(clean_customdata=False)
            scans.append(mesh)
    for obj in set(bpy.data.objects)-before:
        bpy.data.objects.remove(obj, do_unlink=True)
    if not scans:
        raise ValueError(f'{source}: no scanned meshes')
    scanned[source] = scans
    return scans


def active(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def object_from(mesh, name):
    obj = bpy.data.objects.new(name, mesh.copy())
    bpy.context.collection.objects.link(obj)
    return obj


def decimate(obj, target):
    obj.data.calc_loop_triangles()
    count = len(obj.data.loop_triangles)
    if count > target:
        active(obj)
        mod = obj.modifiers.new('Triangle budget', 'DECIMATE')
        mod.ratio = target / count
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.data.calc_loop_triangles()
    return len(obj.data.loop_triangles)


def scan_envelope(obj):
    # Preserve the measured extremes of each masonry stone at long range.
    original = obj.data
    xyz = positions(original)
    axes = np.array([(x,y,z) for x in (-1,1) for y in (-1,1) for z in (-1,1)] + [(0,0,1)])
    relative = (xyz-xyz.mean(axis=0))/np.maximum(np.ptp(xyz,axis=0),.0001)
    indices = np.unique(np.argmax(relative @ axes.T,axis=0))
    mesh = bpy.data.meshes.new('scanned stone envelope')
    hull = bmesh.new()
    for point in xyz[indices]:
        hull.verts.new(point)
    result = bmesh.ops.convex_hull(hull,input=list(hull.verts),use_existing_faces=False)
    discard = [v for v in result['geom_unused'] if isinstance(v,bmesh.types.BMVert)]
    if discard:
        bmesh.ops.delete(hull,geom=discard,context='VERTS')
    bmesh.ops.triangulate(hull,faces=list(hull.faces))
    hull.to_mesh(mesh)
    hull.free()
    # Project each distant face within a small patch of the nearest scan triangle.
    # Independent patch centres avoid pulling a coarse face across atlas islands.
    atlas = mesh.uv_layers.new()
    if original.uv_layers.active:
        original.calc_loop_triangles()
        scans = [tuple(face.vertices) for face in original.loop_triangles]
        tree = BVHTree.FromPolygons(xyz.tolist(), scans, all_triangles=True)
        source_uv = original.uv_layers.active.data
        for face in mesh.polygons:
            point, normal, triangle, _ = tree.find_nearest(face.center)
            if point is None:
                continue
            near = original.loop_triangles[triangle]
            centre = sum((source_uv[i].uv for i in near.loops),Vector((0,0)))/3
            loops = list(face.loop_indices)
            a = mesh.vertices[mesh.loops[loops[0]].vertex_index].co
            b = mesh.vertices[mesh.loops[loops[1]].vertex_index].co
            c = mesh.vertices[mesh.loops[loops[2]].vertex_index].co
            edge = (b-a).normalized()
            vertical = face.normal.cross(edge)
            size = max((b-a).length,(c-a).length,(c-b).length,.001)
            for i in loops:
                delta = mesh.vertices[mesh.loops[i].vertex_index].co-face.center
                atlas.data[i].uv = centre + Vector((delta.dot(edge),delta.dot(vertical)))*(.027/size)
    obj.data = mesh
    if not original.users:
        bpy.data.meshes.remove(original)


def map_ao(source):
    if source in ao_maps:
        return ao_maps[source]
    folder = RAW/source
    path = next(iter(folder.glob('ao.*')), None) or next(iter(folder.glob('arm.*')), None)
    ao = None
    if path:
        image = bpy.data.images.load(str(path), check_existing=True)
        image.colorspace_settings.name = 'Non-Color'
        pixels = np.empty(len(image.pixels), dtype=np.float32)
        image.pixels.foreach_get(pixels)
        ao = pixels.reshape(image.size[1],image.size[0],-1)[...,0]
    ao_maps[source] = ao
    return ao


def add_color(mesh, source):
    for color in list(mesh.color_attributes):
        mesh.color_attributes.remove(color)
    color = mesh.color_attributes.new(name='AO', type='FLOAT_COLOR', domain='POINT')
    mesh.color_attributes.active_color = color
    mesh.color_attributes.render_color_index = 0
    n = len(mesh.vertices)
    ao = map_ao(source)
    if ao is not None and mesh.uv_layers.active:
        uv = np.empty(len(mesh.loops)*2, dtype=np.float32)
        mesh.uv_layers.active.data.foreach_get('uv', uv)
        uv = uv.reshape(-1,2)
        verts = np.empty(len(mesh.loops), dtype=np.int32)
        mesh.loops.foreach_get('vertex_index', verts)
        yy = np.floor(uv[:,1]*ao.shape[0]).astype(int) % ao.shape[0]
        xx = np.floor(uv[:,0]*ao.shape[1]).astype(int) % ao.shape[1]
        shade = np.bincount(verts, weights=ao[yy,xx], minlength=n)
        shade /= np.maximum(np.bincount(verts,minlength=n), 1)
        shade = np.clip(shade, .42, 1.)
    else:
        shade = np.ones(n)
    height = positions(mesh)[:,2]
    shade *= .83+.17*np.clip(height/max(float(height.max())*.35,.001),0,1)
    rgba = np.ones((n,4), dtype=np.float32)
    rgba[:,0] = shade
    color.data.foreach_set('color',rgba.ravel())


def export(name, objects, source, places, size, counts, extra=None):
    for obj in objects:
        add_color(obj.data,source)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    tmp = OUT/('.'+name+'.glb')
    params = dict(filepath=str(tmp), export_format='GLB', use_selection=True, export_yup=True,
                  export_materials='NONE', export_texcoords=True, export_normals=True,
                  export_cameras=False,export_lights=False)
    prop = bpy.ops.export_scene.gltf.get_rna_type().properties
    if 'export_vertex_color' in prop:
        params['export_vertex_color'] = 'NAME'
        params['export_vertex_color_name'] = 'AO'
        params['export_active_vertex_color_when_no_material'] = True
    if 'export_all_vertex_colors' in prop:
        params['export_all_vertex_colors'] = False
    bpy.ops.export_scene.gltf(**params)
    tmp.replace(OUT/(name+'.glb'))
    tex_name = TEXNAME.get(source, source)
    meta = {
        'file': name+'.glb', 'places': list(places), 'sizeMeters': [round(float(size[i]),4) for i in (0,2,1)],
        'collisionRadius': round(float(math.hypot(size[0],size[1])/2),4),
        'textures': {key:f'tex/{tex_name}_{key}.{ext}' for key,ext in
                     [('col','webp'),('nrm','jpg'),('mat','jpg')]},
        'triangles': counts, 'source': source,
    }
    if extra:
        meta.update(extra)
    index[name] = meta
    p = OUT/'.rocks.json'
    p.write_text(json.dumps(index,indent=2)+'\n')
    p.replace(OUT/'rocks.json')
    print(name, counts, meta['sizeMeters'], flush=True)
    for obj in objects:
        mesh = obj.data
        bpy.data.objects.remove(obj,do_unlink=True)
        if not mesh.users:
            bpy.data.meshes.remove(mesh)


def boulder(name):
    source, selected, width, places = ROCKS[name]
    scan = import_scan(source)[selected]
    is_cliff = name.startswith('cliff')
    rotated = 0.
    if is_cliff and dims(scan)[1] > dims(scan)[0]:
        rotated = math.pi/2
    objects, counts = [], []
    for i,budget in enumerate(LOD_CLIFF if is_cliff else LOD_BOULDER):
        obj = object_from(scan, f'lod{i}')
        counts.append(decimate(obj,budget))
        plant(obj.data,width,rotated,longest=not is_cliff)
        objects.append(obj)
    export(name,objects,source,places,dims(objects[0].data),counts)


def pebbles():
    scan = import_scan(PEBBLE)
    samples = [(0,.030,0.,(1.,1.,1.)), (1,.120,.7,(1.,1.,1.)), (2,.068,1.2,(1.,1.,1.)),
               (3,.088,2.2,(1.,1.,1.)), (4,.101,.2,(1.,1.,1.)), (2,.048,1.7,(1.,.76,.55)),
               (0,.058,.3,(.84,1.,1.1)), (1,.077,2.4,(.72,1.,.74))]
    objects, sizes, counts = [], [], []
    for i,(idx,width,turn,stretch) in enumerate(samples):
        obj = object_from(scan[idx],f'stone_{i}')
        counts.append(decimate(obj, 80 + i*10))
        plant(obj.data,width,turn,stretch)
        size = dims(obj.data)
        sizes.append({'node':obj.name,'sizeMeters':[round(float(size[j]),4) for j in (0,2,1)],
                      'collisionRadius':round(float(width/2),4)})
        objects.append(obj)
    export('pebbles',objects,PEBBLE,('glen','jarvi','col','terra','fjell'),(.12,.12,.08),
           counts,{'stones':sizes})


def wall_layout(seed, broken, low):
    rng = random.Random(seed)
    rows = [5,4,5,6] if not low else [3,3,3,4]
    if broken:
        rows = [5,4,3,2] if not low else [3,3,2,1]
    widths = [2,2,2,2] if not broken else [2,1.87,1.41,1.11]
    course_heights = [.33,.28,.27,.24]
    base = 0.
    for row,(count, span, course) in enumerate(zip(rows,widths,course_heights)):
        starts = [0.]
        for i in range(1,count):
            starts.append((i + rng.uniform(-.26,.26))*span/count)
        starts.append(span)
        for n,(left,right) in enumerate(zip(starts,starts[1:])):
            joint = .138 if row != 3 else .106
            width = right-left+joint
            thickness = (.54-.045*row) * rng.uniform(.88,1.1)
            dz = course * rng.uniform(1.06,1.25)
            yield rng.choice((0,1,2,4,5)), rng.uniform(-.35,.35), width, thickness, dz, (
                (left+right)/2-1+(0 if n in (0,count-1) else rng.uniform(-.024,.024)),
                rng.uniform(-.035,.035), base+rng.uniform(-.018,.024))
        base += course*.79


def wall(name, variant):
    scan = import_scan(MOSS)
    objects, counts = [], []
    broken = variant == 3
    for i,budget in enumerate(LOD_WALL):
        layout = list(wall_layout(89+variant*17, broken, i==2))
        pieces = []
        for idx, turn, width, thick, high, location in layout:
            obj = object_from(scan[idx], 'course_stone')
            if i == 2:
                scan_envelope(obj)
            else:
                decimate(obj, budget//len(layout))
            plant(obj.data,width,turn,longest=False)
            xyz = positions(obj.data)
            xyz[:,1] *= thick/np.ptp(xyz[:,1])
            xyz[:,2] *= high/np.ptp(xyz[:,2])
            set_positions(obj.data,xyz+location)
            pieces.append(obj)
        active(pieces[0])
        for obj in pieces:
            obj.select_set(True)
        bpy.ops.object.join()
        obj = pieces[0]
        obj.name = f'lod{i}'
        decimate(obj,budget)
        discard_loose(obj.data)
        xyz = positions(obj.data)
        xyz[:,0] = 2*(xyz[:,0]-xyz[:,0].min())/np.ptp(xyz[:,0])-1
        xyz[:,2] -= xyz[:,2].min()
        xyz[:,2] *= 1.10/xyz[:,2].max()
        set_positions(obj.data,xyz)
        obj.data.calc_loop_triangles()
        counts.append(len(obj.data.loop_triangles))
        objects.append(obj)
    meta = {'segmentLengthMeters':2.0,'brokenEnd':broken}
    export(name,objects,MOSS,('glen',),dims(objects[0].data),counts,meta)


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scanned,ao_maps = {},{}
    index = json.loads((OUT/'rocks.json').read_text()) if (OUT/'rocks.json').exists() else {}
    for selection in sys.argv[sys.argv.index('--')+1:]:
        if selection == 'moss':
            for name in ('boulder_a','boulder_b','boulder_c','boulder_d','boulder_e'):
                boulder(name)
        elif selection == 'first':
            pebbles()
            boulder('boulder_a')
            boulder('boulder_b')
        elif selection == 'glen':
            for name in ('boulder_c','boulder_d','boulder_e'):
                boulder(name)
            for i in range(4):
                wall('wall_'+('abc'[i] if i<3 else 'end'),i)
        elif selection in ROCKS:
            boulder(selection)
        elif selection == 'walls':
            for i in range(4):
                wall('wall_'+('abc'[i] if i<3 else 'end'),i)
        else:
            for name, (_, _, _, places) in ROCKS.items():
                if places[0] == selection:
                    boulder(name)
