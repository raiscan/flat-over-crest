import hashlib
import json
import math
import random
import os
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

ROOT=Path(__file__).resolve().parent
PACKAGE=Path(os.environ.get("CORRAN_OUTPUT",ROOT/"out")).resolve()
args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
draft="draft" in args
level=next((a for a in args if a in {"lod1","lod2"}),None)
first=next((a for a in args if a.isdecimal()),None)
views=list(range(1,16)) if first is None else [int(a) for a in args if a.isdecimal()]
bpy.ops.wm.read_factory_settings(use_empty=True)
file="draft/car.glb" if draft else (f"car_{level}.glb" if level else "car.glb")
bpy.ops.import_scene.gltf(filepath=str(PACKAGE/file))
scene=bpy.context.scene
model=list(scene.objects)
steer_preview=math.radians(float(os.environ.get("CORRAN_STEER_DEG",0)))
scene.render.engine="CYCLES"
prefs=bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type="HIP"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use=device.type=="HIP"
    if any(d.use for d in prefs.devices):
        scene.cycles.device="GPU"
except (RuntimeError, TypeError) as err:
    print("HIP unavailable:",err)
scene.cycles.samples=10 if draft else int(os.environ.get("CORRAN_SAMPLES","64"))
scene.cycles.use_denoising=True
scene.cycles.max_bounces=7
scene.cycles.transparent_max_bounces=8
scene.cycles.adaptive_threshold=.12 if draft else .035
scene.render.resolution_x=1920
scene.render.resolution_y=1080
scene.render.resolution_percentage=42 if draft else int(os.environ.get("CORRAN_PERCENT","100"))
scene.render.image_settings.file_format="PNG"
scene.view_settings.view_transform="AgX"
scene.view_settings.look="AgX - Medium High Contrast"
scene.view_settings.exposure=-.28
scene.world=bpy.data.worlds.new("Environment")
scene.world.use_nodes=True
world=scene.world.node_tree
background=world.nodes.get("Background")
background.inputs[0].default_value=(.53,.62,.73,1)
background.inputs[1].default_value=.22
camera_sky=world.nodes.new("ShaderNodeBackground")
camera_sky.inputs["Color"].default_value=(.017,.019,.021,1)
sky_mix=world.nodes.new("ShaderNodeMixShader")
sky_rays=world.nodes.new("ShaderNodeLightPath")

def aim(obj,p):
    obj.rotation_euler=(Vector(p)-obj.location).to_track_quat("-Z","Y").to_euler()

def area(name,location,target,power,color,size,short):
    light=bpy.data.lights.new(name,"AREA")
    light.shape="RECTANGLE"
    light.energy=power
    light.color=color
    light.size=size
    light.size_y=short
    obj=bpy.data.objects.new(name,light)
    scene.collection.objects.link(obj)
    obj.location=location
    aim(obj,target)
    return obj

studio=[
    area("Ceiling silk",(1.0,.30,4.6),(0,.1,.30),1430,(1,.94,.84),7.4,3.08),
    area("Door strip",(-3.7,1.7,2.65),(0,0,.55),735,(.84,.90,1),5.9,1.06),
    area("Return strip",(3.2,-2.7,2.35),(0,0,.55),527,(1,.91,.83),4.8,.71),
    area("Nose bounce",(-.55,4.7,1.75),(0,.4,.49),410,(.86,.92,1),4.0,2.4),
    area("Tail bounce",(.15,-4.7,1.75),(0,-.4,.52),445,(1,.9,.81),4.0,2.4),
]
zebra=[area(f"Reflection {i}",(-1.55+i*.57,0,3.28),(0,0,.6),235,(1,1,1),.155,7.7) for i in range(7)]
floor=bpy.data.materials.new("Studio concrete")
floor.use_nodes=True
nt=floor.node_tree
bs=nt.nodes.get("Principled BSDF")
bs.inputs["Roughness"].default_value=.67
noise=nt.nodes.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value=12
noise.inputs["Detail"].default_value=3.5
texco=nt.nodes.new("ShaderNodeTexCoord")
nt.links.new(texco.outputs["Object"],noise.inputs["Vector"])
ramp=nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color=(.070,.075,.075,1)
ramp.color_ramp.elements[1].color=(.17,.158,.143,1)
nt.links.new(noise.outputs["Fac"],ramp.inputs["Fac"])
nt.links.new(ramp.outputs["Color"],bs.inputs["Base Color"])
bump=nt.nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value=.25
bump.inputs["Distance"].default_value=.012
nt.links.new(noise.outputs["Fac"],bump.inputs["Height"])
nt.links.new(bump.outputs["Normal"],bs.inputs["Normal"])
bpy.ops.mesh.primitive_plane_add(size=2000,location=(0,0,-.006))
ground=bpy.context.object
ground.data.materials.append(floor)

def studio_sweep():
    ring_count=112
    vert=[]
    faces=[]
    cross_section=[(7.8+4.2*math.sin(t*math.pi/2),
                    -.004+4.2*(1-math.cos(t*math.pi/2))) for t in (i/24 for i in range(25))]
    cross_section.append((12,17))
    for radius,z in cross_section:
        for k in range(ring_count):
            t=k*math.tau/ring_count
            vert.append((radius*math.cos(t),radius*math.sin(t),z))
    for j in range(len(cross_section)-1):
        for k in range(ring_count):
            m=(k+1)%ring_count
            i=j*ring_count
            faces.append((i+k,i+ring_count+k,i+ring_count+m,i+m))
    mesh=bpy.data.meshes.new("Studio sweep")
    mesh.from_pydata(vert,[],faces)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth=True
    paper=bpy.data.materials.new("Studio sweep")
    paper.use_nodes=True
    nt=paper.node_tree
    shader=nt.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.80
    shader.inputs["Specular IOR Level"].default_value=.13
    coord=nt.nodes.new("ShaderNodeNewGeometry")
    separate=nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(coord.outputs["Position"],separate.inputs[0])
    remap=nt.nodes.new("ShaderNodeMapRange")
    remap.interpolation_type="SMOOTHERSTEP"
    remap.inputs["From Min"].default_value=0
    remap.inputs["From Max"].default_value=4.4
    nt.links.new(separate.outputs["Z"],remap.inputs["Value"])
    tone=nt.nodes.new("ShaderNodeValToRGB")
    tone.color_ramp.elements[0].color=(.12,.116,.108,1)
    tone.color_ramp.elements[1].color=(.031,.034,.040,1)
    nt.links.new(remap.outputs[0],tone.inputs[0])
    nt.links.new(tone.outputs["Color"],shader.inputs["Base Color"])
    mesh.materials.append(paper)
    obj=bpy.data.objects.new("Studio sweep",mesh)
    scene.collection.objects.link(obj)
    return obj

cove=studio_sweep()

if not draft:
    config=json.loads((PACKAGE/"tex/materials.json").read_text())
    for name,entry in config.items():
        surface=bpy.data.materials.get(name)
        if not surface:
            continue
        nt=surface.node_tree
        shader=next(n for n in nt.nodes if n.type=="BSDF_PRINCIPLED")
        input=shader.inputs["Base Color"]
        for link in list(input.links):
            nt.links.remove(link)
        input.default_value=(*entry["base_color"],1)
        colorfile=entry["textures"].get("base_color")
        if colorfile:
            image=nt.nodes.new("ShaderNodeTexImage")
            image.image=bpy.data.images.load(str(PACKAGE/"tex"/colorfile),check_existing=True)
            nt.links.new(image.outputs["Color"],input)
        normals=next((n for n in nt.nodes if n.type=="NORMAL_MAP"),None)
        if normals:
            normals.inputs["Strength"].default_value=.13
weather_control=None
paint=bpy.data.materials.get("paint")
if paint:
    nt=paint.node_tree
    shader=nt.nodes.get("Principled BSDF")
    texdir=PACKAGE/"tex"
    mask_file=texdir/"livery_mask.png"
    if mask_file.exists() and not draft:
        mask=nt.nodes.new("ShaderNodeTexImage")
        mask.image=bpy.data.images.load(str(mask_file))
        mask.image.colorspace_settings.name="Non-Color"
        sep=nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(mask.outputs["Color"],sep.inputs["Color"])
        colors=[(.109,.011,.037,1),(.76,.70,.54,1),(.91,.35,.051,1)]
        src=None
        for idx,key in enumerate(("Red","Green","Blue")):
            mix=nt.nodes.new("ShaderNodeMixRGB")
            nt.links.new(sep.outputs[key],mix.inputs[0])
            mix.inputs[1].default_value=colors[0]
            mix.inputs[2].default_value=colors[idx]
            if src:
                nt.links.new(src,mix.inputs[1])
            src=mix.outputs["Color"]
        decal_file=texdir/"livery_decals.webp"
        if decal_file.exists():
            decal=nt.nodes.new("ShaderNodeTexImage")
            decal.image=bpy.data.images.load(str(decal_file))
            composite=nt.nodes.new("ShaderNodeMixRGB")
            nt.links.new(decal.outputs["Alpha"],composite.inputs[0])
            nt.links.new(src,composite.inputs[1])
            nt.links.new(decal.outputs[0],composite.inputs[2])
            src=composite.outputs[0]
        number_path=None
        if (texdir/"number.json").exists() and (texdir/"digits.png").exists():
            data=(texdir/"number.json").read_bytes()+(texdir/"digits.png").read_bytes()
            art_key=hashlib.sha256(data).hexdigest()[:16]
            number_path=ROOT.parents[1]/f"cache/car_b/number-proof-{art_key}.png"
        if number_path and number_path.exists():
            number_print=nt.nodes.new("ShaderNodeTexImage")
            number_print.image=bpy.data.images.load(str(number_path),check_existing=True)
            number_mix=nt.nodes.new("ShaderNodeMixRGB")
            nt.links.new(number_print.outputs["Alpha"],number_mix.inputs[0])
            nt.links.new(src,number_mix.inputs[1])
            nt.links.new(number_print.outputs["Color"],number_mix.inputs[2])
            src=number_mix.outputs[0]
        dirt=nt.nodes.new("ShaderNodeVertexColor")
        dirt.layer_name="COLOR_0"
        rgb=nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(dirt.outputs["Color"],rgb.inputs["Color"])
        coords=nt.nodes.new("ShaderNodeTexCoord")
        stretch=nt.nodes.new("ShaderNodeVectorMath")
        stretch.operation="MULTIPLY"
        stretch.inputs[1].default_value=(12,7,24)
        nt.links.new(coords.outputs["Object"],stretch.inputs[0])
        plaster=nt.nodes.new("ShaderNodeTexNoise")
        plaster.inputs["Scale"].default_value=1.7
        plaster.inputs["Detail"].default_value=4.6
        plaster.inputs["Roughness"].default_value=.71
        nt.links.new(stretch.outputs[0],plaster.inputs["Vector"])
        speckle=nt.nodes.new("ShaderNodeValToRGB")
        speckle.color_ramp.elements[0].position=.29
        speckle.color_ramp.elements[1].position=.76
        nt.links.new(plaster.outputs["Fac"],speckle.inputs["Fac"])
        deposit=nt.nodes.new("ShaderNodeMath")
        deposit.operation="MULTIPLY"
        nt.links.new(rgb.outputs["Green"],deposit.inputs[0])
        nt.links.new(speckle.outputs["Color"],deposit.inputs[1])
        weather_control=nt.nodes.new("ShaderNodeMath")
        weather_control.operation="MULTIPLY"
        nt.links.new(deposit.outputs[0],weather_control.inputs[0])
        grit_mix=nt.nodes.new("ShaderNodeMixRGB")
        nt.links.new(weather_control.outputs[0],grit_mix.inputs[0])
        nt.links.new(src,grit_mix.inputs[1])
        grit_mix.inputs[2].default_value=(.165,.125,.089,1)
        nt.links.new(grit_mix.outputs[0],shader.inputs["Base Color"])
        grain_rough=nt.nodes.new("ShaderNodeMath")
        grain_rough.operation="MULTIPLY_ADD"
        nt.links.new(weather_control.outputs[0],grain_rough.inputs[0])
        grain_rough.inputs[1].default_value=.43
        grain_rough.inputs[2].default_value=.224
        nt.links.new(grain_rough.outputs[0],shader.inputs["Roughness"])
    geometry=nt.nodes.new("ShaderNodeTexCoord")
    orange=nt.nodes.new("ShaderNodeTexNoise")
    orange.inputs["Scale"].default_value=388
    orange.inputs["Detail"].default_value=1.6
    nt.links.new(geometry.outputs["Object"],orange.inputs["Vector"])
    peel=nt.nodes.new("ShaderNodeBump")
    peel.inputs["Distance"].default_value=.00034
    peel.inputs["Strength"].default_value=.14
    nt.links.new(orange.outputs["Fac"],peel.inputs["Height"])
    if shader.inputs["Normal"].is_linked:
        nt.links.new(shader.inputs["Normal"].links[0].from_socket,peel.inputs["Normal"])
    nt.links.new(peel.outputs["Normal"],shader.inputs["Normal"])
    nt.links.new(peel.outputs["Normal"],shader.inputs["Coat Normal"])

for name in ("glass","lamp_glass"):
    mat=bpy.data.materials.get(name)
    if mat:
        nt=mat.node_tree
        bs=nt.nodes.get("Principled BSDF")
        bs.inputs["Alpha"].default_value=1
        transparent=nt.nodes.new("ShaderNodeBsdfTransparent")
        transparent.inputs[0].default_value=(.81,.88,.85,1) if name=="glass" else (.97,.97,.96,1)
        lobe=nt.nodes.new("ShaderNodeBsdfGlossy")
        lobe.inputs["Roughness"].default_value=.044 if name=="glass" else .077
        if name=="lamp_glass":
            coord=nt.nodes.new("ShaderNodeTexCoord")
            wave=nt.nodes.new("ShaderNodeTexWave")
            wave.inputs["Scale"].default_value=58
            wave.inputs["Detail"].default_value=0
            nt.links.new(coord.outputs["Object"],wave.inputs["Vector"])
            grooves=nt.nodes.new("ShaderNodeBump")
            grooves.inputs["Distance"].default_value=.00030
            grooves.inputs["Strength"].default_value=.27
            nt.links.new(wave.outputs["Fac"],grooves.inputs["Height"])
            nt.links.new(grooves.outputs["Normal"],lobe.inputs["Normal"])

        geo_node=nt.nodes.new("ShaderNodeNewGeometry")
        dot=nt.nodes.new("ShaderNodeVectorMath")
        dot.operation="DOT_PRODUCT"
        nt.links.new(geo_node.outputs["Normal"],dot.inputs[0])
        nt.links.new(geo_node.outputs["Incoming"],dot.inputs[1])
        absolute=nt.nodes.new("ShaderNodeMath")
        absolute.operation="ABSOLUTE"
        nt.links.new(dot.outputs["Value"],absolute.inputs[0])
        complement=nt.nodes.new("ShaderNodeMath")
        complement.operation="SUBTRACT"
        complement.inputs[0].default_value=1
        nt.links.new(absolute.outputs[0],complement.inputs[1])
        power=nt.nodes.new("ShaderNodeMath")
        power.operation="POWER"
        power.inputs[1].default_value=4.5
        nt.links.new(complement.outputs[0],power.inputs[0])
        fresnel=nt.nodes.new("ShaderNodeMath")
        fresnel.operation="MULTIPLY_ADD"
        fresnel.inputs[1].default_value=.88
        fresnel.inputs[2].default_value=.066 if name=="glass" else .023
        nt.links.new(power.outputs[0],fresnel.inputs[0])
        mix=nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(fresnel.outputs[0],mix.inputs[0])
        nt.links.new(transparent.outputs[0],mix.inputs[1])
        nt.links.new(lobe.outputs[0],mix.inputs[2])
        nt.links.new(mix.outputs[0],nt.nodes.get("Material Output").inputs[0])

VIEWS=[
 ("01_front34",(6.4,6.7,2.35),(0,.12,.59),67),
 ("02_side",(8.6,.055,1.47),(0,0,.66),58),
 ("03_rear34",(-5.6,-7.6,2.28),(0,-.1,.58),67),
 ("04_front",(0,8.05,1.63),(0,0,.66),70),
 ("05_rear",(0,-8.30,1.65),(0,0,.66),70),
 ("06_top34",(5.81,6.47,6.31),(0,-.07,.61),59),
 ("07_wheel_close",(2.77,2.11,.78),(.73,1.245,.325),70),
 ("08_headlamp_close",(2.32,3.85,1.14),(.40,1.99,.625),68),
 ("09_tail_close",(-2.17,-3.86,1.14),(-.42,-2.04,.67),71),
 ("10_cockpit",(.36,-.25,1.12),(.306,.95,1.014),36/(2*math.tan(math.radians(37.5)))),
 ("11_interior_side",(2.75,.75,1.67),(.09,-.15,.82),55),
 ("12_low_front_gravel",(-6.45,7.09,1.20),(0,.02,.54),71),
 ("13_zebra",(5.65,5.4,2.33),(0,0,.62),57),
 ("14_clay",(6.4,6.7,2.35),(0,.12,.59),67),
 ("15_chase",(0,-5.5,1.6),(0,.61,.68),36/(2*math.tan(math.radians(32.5)))),
]
bpy.ops.object.camera_add()
camera=bpy.context.object
scene.camera=camera
camera.data.lens=70
camera.data.sensor_width=36
camera.data.clip_start=.035
camera.data.clip_end=1800
camera.data.dof.use_dof=False
clay=bpy.data.materials.new("Clay")
clay.diffuse_color=(.38,.36,.32,1)
clay.use_nodes=True
clay.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=clay.diffuse_color
clay.node_tree.nodes.get("Principled BSDF").inputs["Roughness"].default_value=.37
cache=ROOT.parents[1]/"cache/car_b"
hdrfile=cache/"spruit_sunrise_2k.hdr"
forest_hdr=cache/"forest_slope_2k.hdr"
def road_material():
    road=bpy.data.materials.new("Gravel road")
    road.use_nodes=True
    nodes=road.node_tree.nodes
    links=road.node_tree.links
    shader=nodes.get("Principled BSDF")
    coords=nodes.new("ShaderNodeTexCoord")
    mapping=nodes.new("ShaderNodeVectorMath")
    mapping.operation="SCALE"
    mapping.inputs["Scale"].default_value=.73
    links.new(coords.outputs["Object"],mapping.inputs[0])
    for key,slot in (("diff","Base Color"),("nor_gl","Normal"),("rough","Roughness")):
        path=cache/f"gravel_road_{key}_2k.jpg"
        im=nodes.new("ShaderNodeTexImage")
        im.image=bpy.data.images.load(str(path))
        links.new(mapping.outputs[0],im.inputs["Vector"])
        if key!="diff":
            im.image.colorspace_settings.name="Non-Color"
        source=im.outputs["Color"]
        if key=="nor_gl":
            normal=nodes.new("ShaderNodeNormalMap")
            normal.inputs["Strength"].default_value=.57
            links.new(source,normal.inputs["Color"])
            source=normal.outputs[0]
        links.new(source,shader.inputs[slot])
    fade=nodes.new("ShaderNodeVectorMath")
    fade.operation="LENGTH"
    links.new(coords.outputs["Object"],fade.inputs[0])
    blend=nodes.new("ShaderNodeMapRange")
    blend.interpolation_type="SMOOTHERSTEP"
    blend.inputs["From Min"].default_value=13
    blend.inputs["From Max"].default_value=34
    links.new(fade.outputs["Value"],blend.inputs["Value"])
    transparency=nodes.new("ShaderNodeBsdfTransparent")
    mix_shader=nodes.new("ShaderNodeMixShader")
    links.new(blend.outputs["Result"],mix_shader.inputs[0])
    links.new(shader.outputs[0],mix_shader.inputs[1])
    links.new(transparency.outputs[0],mix_shader.inputs[2])
    links.new(mix_shader.outputs[0],nodes.get("Material Output").inputs[0])
    return road

directory=PACKAGE/("draft" if draft else "renders")
if "workprint" in args:
    directory=cache/"workprint"
    if level:
        directory=directory/level
directory.mkdir(parents=True,exist_ok=True)

def verge_height(x,y):
    seam=3.90+.45*math.sin(y*.43)+.22*math.sin(y*1.2)
    t=max(0,min(1,(x-seam)/6.0))
    rise=.74+.27*math.sin(.36*y)+.17*math.sin(.69*y+x*.45)
    lip=2.72+.27*math.sin(.31*y+.9)+.16*math.sin(1.1*y)
    q=max(0,min(1,(-x-lip)/3.7))
    left=.33+.14*math.sin(.43*y+1.3)+.10*math.sin(.74*y+x*.41)
    return -.006+rise*t*t*(3-2*t)+left*q*q*(3-2*q)

def outdoor_terrain(road):
    vs=[]
    faces=[]
    for j in range(151):
        y=-44+j*.58
        for i in range(110):
            x=-18+i*.58
            vs.append((x,y,verge_height(x,y)))
    for j in range(150):
        for i in range(109):
            k=j*110+i
            faces.append((k,k+1,k+111,k+110))
    data=bpy.data.meshes.new("Road surface and verge")
    data.from_pydata(vs,[],faces)
    data.update()
    uv=data.uv_layers.new(name="UVMap")
    for poly in data.polygons:
        poly.use_smooth=True
        for i in poly.loop_indices:
            x,y,z=vs[data.loops[i].vertex_index]
            uv.data[i].uv=(x*.73,y*.73)
    obj=bpy.data.objects.new("Road surface and verge",data)
    data.materials.append(road)
    scene.collection.objects.link(obj)
    return obj

def scatter_gravel_and_grass():
    rr=random.Random(1203)
    vertices=[]
    faces=[]
    colors=[]
    for _ in range(15300):
        x=rr.uniform(-9.0,13.0)
        y=rr.uniform(-12.0,13.0)
        track=abs(abs(x)-.78)
        if track<.145 and rr.random()<.76:
            continue
        r=.004+.029*rr.random()**4.4
        sx=rr.uniform(.65,1.31)
        sy=rr.uniform(.59,1.29)
        h=r*rr.uniform(.23,.71)
        n=len(vertices)
        z=verge_height(x,y)
        angle=rr.uniform(0,math.tau)
        for ring in (0,1):
            for j in range(5):
                t=angle+j*math.tau/5
                factor=rr.uniform(.73,1.20)*(.57 if ring else 1)
                vertices.append((x+r*sx*math.cos(t)*factor,y+r*sy*math.sin(t)*factor,
                                 z+(h*rr.uniform(.62,1.06) if ring else -.003)))
        c=rr.randrange(5)
        faces.append(tuple(range(n+5,n+10)))
        colors.append(c)
        for j in range(5):
            m=(j+1)%5
            faces.append((n+j,n+m,n+m+5,n+j+5))
            colors.append(c)
    for _ in range(6310):
        x=rr.uniform(2.55,21.0)
        if rr.random()<.36:
            x=-x*.78
        y=rr.uniform(-23.0,12.0)
        if abs(x)<2.56+.48*math.sin(y*.54) or rr.random()<.16:
            continue
        n=len(vertices)
        c=rr.randrange(5,9)
        for j in range(rr.randint(3,7)):
            xx=x+rr.uniform(-.055,.055)
            yy=y+rr.uniform(-.055,.055)
            z=verge_height(xx,yy)
            width=rr.uniform(.003,.012)
            height=rr.uniform(.034,.26)*(1.16 if x>6.5 else .69)
            t=n+j*3
            vertices.extend(((xx-width,yy,z),(xx+width,yy,z),(xx+rr.uniform(-.10,.10),yy+rr.uniform(-.06,.07),z+height)))
            faces.append((t,t+1,t+2))
            colors.append(c)
    data=bpy.data.meshes.new("Roadside gravel and grass")
    data.from_pydata(vertices,[],faces)
    data.update()
    colorsets=((.054,.049,.043),(.110,.095,.077),(.163,.136,.107),(.259,.221,.180),(.335,.285,.228),
               (.098,.093,.032),(.16,.137,.042),(.13,.145,.052),(.198,.153,.061))
    for rgb in colorsets:
        mat=bpy.data.materials.new("Road grain")
        mat.diffuse_color=(*rgb,1)
        mat.use_nodes=True
        p=mat.node_tree.nodes.get("Principled BSDF")
        p.inputs["Base Color"].default_value=mat.diffuse_color
        p.inputs["Roughness"].default_value=.89
        data.materials.append(mat)
    for poly,color in zip(data.polygons,colors):
        poly.material_index=color
    obj=bpy.data.objects.new("Roadside gravel and grass",data)
    scene.collection.objects.link(obj)
    return obj

outdoor=bool({12,15}.intersection(views)) and (cache/"gravel_road_diff_2k.jpg").exists()
stones=scatter_gravel_and_grass() if outdoor else None
terrain=outdoor_terrain(road_material()) if outdoor else None
for index in views:
    outside=index in (12,15)
    name,loc,target,lens=VIEWS[index-1]
    clay_slots=[]
    if index==14:
        for obj in model:
            for slot in obj.material_slots:
                clay_slots.append((slot,slot.material))
                slot.material=clay
    if weather_control:
        weather_control.inputs[1].default_value=.64 if outside else 0
    for obj in studio:
        obj.hide_render=index==13 or (outside and hdrfile.exists())
    for obj in zebra:
        obj.hide_render=index!=13
    background.inputs[1].default_value=.045 if index==13 else .22
    world.links.clear()
    cove.hide_render=outside
    if terrain:
        terrain.hide_render=not outside
        stones.hide_render=not outside
        ground.hide_render=outside
    output=world.nodes.get("World Output").inputs[0]
    world.links.new(background.outputs[0],sky_mix.inputs[1])
    world.links.new(camera_sky.outputs[0],sky_mix.inputs[2])
    world.links.new(sky_rays.outputs["Is Camera Ray"],sky_mix.inputs[0])
    world.links.new(sky_mix.outputs[0],output)
    if outside and hdrfile.exists():
        hdri=world.nodes.new("ShaderNodeTexEnvironment")
        hdr=forest_hdr if index==15 and forest_hdr.exists() else hdrfile
        hdri.image=bpy.data.images.load(str(hdr),check_existing=True)
        tc=world.nodes.new("ShaderNodeTexCoord")
        rotate=world.nodes.new("ShaderNodeVectorRotate")
        rotate.rotation_type="Z_AXIS"
        rotate.inputs["Angle"].default_value=math.radians(42 if hdr==forest_hdr else (168 if index==15 else 123))
        inverse=world.nodes.new("ShaderNodeVectorMath")
        inverse.operation="SCALE"
        inverse.inputs["Scale"].default_value=-1
        world.links.new(tc.outputs["Normal"],inverse.inputs[0])
        world.links.new(inverse.outputs[0],rotate.inputs["Vector"])
        world.links.new(rotate.outputs[0],hdri.inputs["Vector"])
        world.links.new(hdri.outputs["Color"],background.inputs[0])
        world.links.new(background.outputs[0],output)
        background.inputs[1].default_value=1.02 if hdr==forest_hdr else .94
        fill=studio[0]
        fill.hide_render=False
        fill.data.energy=290
        noise.inputs["Scale"].default_value=38
        ramp.color_ramp.elements[0].color=(.050,.042,.028,1)
        ramp.color_ramp.elements[1].color=(.38,.30,.18,1)
        bump.inputs["Distance"].default_value=.045
    if not outside:
        ground.data.materials[0]=floor
        ramp.color_ramp.elements[0].color=(.070,.075,.075,1)
        ramp.color_ramp.elements[1].color=(.17,.158,.143,1)
        noise.inputs["Scale"].default_value=12
        bump.inputs["Distance"].default_value=.012
    strip_settings=[]
    if index==13:
        # Keep the diagnostic finish scoped to the strip-light shot.
        nt=paint.node_tree
        shader=next(node for node in nt.nodes if node.type=="BSDF_PRINCIPLED")
        for field,value in (("Base Color",(.061,.066,.079,1)),("Roughness",.16),("Metallic",.60)):
            socket=shader.inputs[field]
            initial=socket.default_value
            prior=tuple(initial) if field=="Base Color" else initial
            strip_settings.append((socket,prior,[link.from_socket for link in socket.links]))
            for link in list(socket.links):
                nt.links.remove(link)
            socket.default_value=value
    for obj in model:
        key=obj.name
        obj.hide_render=(key.startswith("crew") and index in (10,11)) or (key=="hands" and index!=10) or (index==11 and key in ("door_FR","door_RR","glass","mirror_R"))
    if not outside:
        studio[0].data.energy=1430
    posed=[]
    if index==10 and steer_preview:
        delta=Quaternion((0,-1,0),steer_preview)
        for obj in model:
            if obj.name in {"steering_wheel","hands"}:
                obj.rotation_mode="QUATERNION"
                posed.append((obj,obj.rotation_quaternion.copy()))
                obj.rotation_quaternion=obj.rotation_quaternion@delta
    camera.location=loc
    aim(camera,target)
    camera.data.lens=lens
    final=directory/(name+".png")
    temporary=directory/("."+name+".build.png")
    scene.render.filepath=str(temporary)
    bpy.ops.render.render(write_still=True)
    temporary.replace(final)
    for slot,material in clay_slots:
        slot.material=material
    for obj,rotation in posed:
        obj.rotation_quaternion=rotation
    for socket,value,links in strip_settings:
        socket.default_value=value
        for source in links:
            paint.node_tree.links.new(source,socket)

