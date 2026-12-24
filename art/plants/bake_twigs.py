"""Orthographically bake original Poly Haven twig meshes into branch-card atlases."""
from pathlib import Path
import math
import sys

import bpy
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]
CACHE=ROOT/"cache/plants"
FIR=("twig_main_a_LOD1","twig_main_b_LOD1","twig_main_c_LOD1","twig_tip_d_LOD1")
PINE=("twig_a_LOD1","twig_c_LOD1","twig_e_LOD1","twig_g_LOD1")
SCENE=bpy.context.scene


def images(id):
    materials=[]
    maps=("diff","alpha","nor_gl","rough")
    for tag in maps:
        p=next(CACHE.glob(f"{id}_twig_{tag}_2k.*"))
        im=bpy.data.images.load(str(p.resolve()),check_existing=True)
        if tag!="diff":
            im.colorspace_settings.name="Non-Color"
        materials.append(im)
    return materials


def shader(id,mode,maps):
    mat=bpy.data.materials.new(f"{id}_{mode}")
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    nodes.clear()
    link=mat.node_tree.links.new
    colour,alpha,nrm,rough=[nodes.new("ShaderNodeTexImage") for _ in maps]
    for node,image in zip((colour,alpha,nrm,rough),maps):
        node.image=image
    cutoff=nodes.new("ShaderNodeMath")
    cutoff.operation="GREATER_THAN"
    cutoff.inputs[1].default_value=.50
    link(alpha.outputs["Color"],cutoff.inputs[0])
    emitter=nodes.new("ShaderNodeEmission")
    if mode=="color":
        multiply=nodes.new("ShaderNodeMixRGB")
        multiply.blend_type="MULTIPLY"
        multiply.inputs[0].default_value=1.
        multiply.inputs[2].default_value=(.73,.86,.69,1.) if id.startswith("fir") else (.87,.91,.68,1.)
        link(colour.outputs[0],multiply.inputs[1])
        link(multiply.outputs[0],emitter.inputs[0])
    elif mode=="normal":
        normal=nodes.new("ShaderNodeNormalMap")
        normal.inputs["Strength"].default_value=.42
        link(nrm.outputs["Color"],normal.inputs["Color"])
        channels=nodes.new("ShaderNodeSeparateXYZ")
        link(normal.outputs[0],channels.inputs[0])
        backface=nodes.new("ShaderNodeMath")
        backface.operation="LESS_THAN"
        backface.inputs[1].default_value=0.
        link(channels.outputs["Z"],backface.inputs[0])
        sign=nodes.new("ShaderNodeMath")
        sign.operation="MULTIPLY_ADD"
        sign.inputs[1].default_value=-2.
        sign.inputs[2].default_value=1.
        link(backface.outputs[0],sign.inputs[0])
        face=nodes.new("ShaderNodeVectorMath")
        face.operation="SCALE"
        link(normal.outputs[0],face.inputs[0])
        link(sign.outputs[0],face.inputs[3])
        nudge=nodes.new("ShaderNodeVectorMath")
        nudge.operation="ADD"
        nudge.inputs[1].default_value=(0.,0.,.65)
        link(face.outputs[0],nudge.inputs[0])
        norm=nodes.new("ShaderNodeVectorMath")
        norm.operation="NORMALIZE"
        link(nudge.outputs[0],norm.inputs[0])
        enc=nodes.new("ShaderNodeVectorMath")
        enc.operation="MULTIPLY_ADD"
        enc.inputs[1].default_value=(.5,.5,.5)
        enc.inputs[2].default_value=(.5,.5,.5)
        link(norm.outputs[0],enc.inputs[0])
        link(enc.outputs[0],emitter.inputs[0])
    else:
        packed=nodes.new("ShaderNodeCombineColor")
        packed.inputs["Green"].default_value=.33 if id.startswith("fir") else .41
        packed.inputs["Blue"].default_value=.93
        link(rough.outputs["Color"],packed.inputs["Red"])
        link(packed.outputs[0],emitter.inputs[0])
    clear=nodes.new("ShaderNodeBsdfTransparent")
    mix=nodes.new("ShaderNodeMixShader")
    link(cutoff.outputs[0],mix.inputs[0])
    link(clear.outputs[0],mix.inputs[1])
    link(emitter.outputs[0],mix.inputs[2])
    out=nodes.new("ShaderNodeOutputMaterial")
    link(mix.outputs[0],out.inputs[0])
    return mat


def bake(id,names,device):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global SCENE
    SCENE=bpy.context.scene
    path=next((CACHE/id).glob("*.blend"))
    selected=[f"{id}_{n}" for n in names]
    with bpy.data.libraries.load(str(path.resolve())) as (source,target):
        target.objects=selected
    originals=target.objects
    placed=[]
    for i,obj in enumerate(originals):
        if obj is None:
            raise RuntimeError(f"{id}: missing {selected[i]}")
        SCENE.collection.objects.link(obj)
        # An upper view resolves the scans' needle fans and shows the real branch silhouette.
        lo,hi=Vector(obj.bound_box[0]),Vector(obj.bound_box[6])
        s=min(.90/(hi.y-lo.y),.90/max(.01,hi.x-lo.x))
        if id.startswith("pine"):
            extras=[]
            for j,supp in enumerate((originals[(i+1)%4],originals[(i+3)%4])):
                extra=supp.copy()
                extra.data=supp.data.copy()
                SCENE.collection.objects.link(extra)
                q0,q1=Vector(extra.bound_box[0]),Vector(extra.bound_box[6])
                qscale=.43/max(.01,q1.y-q0.y)
                extra.scale=(qscale*.77,qscale,qscale*.70)
                extra.location=(-.5+i%2 + .025*(-1 if j else 1), .5-i//2-.34+.18*j, .03*(j+1))
                extra.rotation_euler=(.10,(-1 if j else 1)*.14,(.62 if j else -.69))
                extras.append(extra)
            placed.extend(extras)
        obj.data=obj.data.copy()
        obj.location=(-.5+i%2, .5-i//2-.45, 0.)
        obj.scale=(s,s,s)
        obj.rotation_euler=(.09*(i-1.5),.09*(1 if i%2 else -1),-.08+.055*i)
        placed.append(obj)
    camdata=bpy.data.cameras.new("Branch scan orthographic")
    cam=bpy.data.objects.new("Branch scan orthographic",camdata)
    SCENE.collection.objects.link(cam)
    cam.location=(0.,0.,6.)
    camdata.type="ORTHO"
    camdata.ortho_scale=2.
    SCENE.camera=cam
    SCENE.render.engine="CYCLES"
    SCENE.cycles.samples=10
    SCENE.cycles.use_denoising=False
    SCENE.cycles.transparent_max_bounces=24
    SCENE.render.film_transparent=True
    SCENE.render.image_settings.file_format="PNG"
    SCENE.render.image_settings.color_mode="RGBA"
    SCENE.render.resolution_x=2048
    SCENE.render.resolution_y=2048
    SCENE.render.resolution_percentage=100
    if device=="HIP":
        prefs=bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type="HIP"
        prefs.refresh_devices()
        for d in prefs.devices:
            d.use=d.type=="HIP"
        SCENE.cycles.device="GPU"
    source_images=images(id)
    for channel in ("color","normal","packed"):
        mat=shader(id,channel,source_images)
        for obj in placed:
            obj.data.materials.clear()
            obj.data.materials.append(mat)
        SCENE.view_settings.view_transform="Standard" if channel=="color" else "Raw"
        SCENE.view_settings.look="None"
        SCENE.render.filepath=str(CACHE/"branch_bakes"/f"{id}_{channel}.png")
        bpy.ops.render.render(write_still=True)


if __name__=="__main__":
    device=sys.argv[-1] if "--" in sys.argv else "CPU"
    (CACHE/"branch_bakes").mkdir(exist_ok=True)
    bake("fir_tree_01",FIR,device)
    bake("pine_tree_01",PINE,device)
