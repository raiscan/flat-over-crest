"""Build Blender validation scenes from the shipped GLBs and external atlases."""
from array import array
from collections import defaultdict
import json
from math import atan2, cos, exp, hypot, pi, sin, sqrt, tau
from pathlib import Path
import random
import struct
import sys

import bpy
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]
ASSETS=ROOT/"assets/plants"
CACHE=ROOT/"cache/plants"
RENDERS=ROOT/"art/plants/renders"
SCENE=bpy.context.scene
MATS={}


def texture(nodes,path,linear=False):
    path=str(path.resolve())
    im=bpy.data.images.load(path,check_existing=True)
    if linear:
        im.colorspace_settings.name="Non-Color"
    node=nodes.new("ShaderNodeTexImage")
    node.image=im
    return node


def plant_mat(variant,name):
    pack=variant["materials"][name]
    tag=(name,pack["color"])
    if tag in MATS:
        return MATS[tag]
    m=bpy.data.materials.new(Path(pack["color"]).stem)
    m.use_nodes=True
    n=m.node_tree.nodes
    link=m.node_tree.links.new
    p=n.get("Principled BSDF")
    out=n.get("Material Output")
    col=texture(n,ASSETS/pack["color"])
    nrm=texture(n,ASSETS/pack["normal"],True)
    packed=texture(n,ASSETS/pack["material"],True)
    norm=n.new("ShaderNodeNormalMap")
    norm.inputs["Strength"].default_value=.78 if name=="bark" else .44
    link(nrm.outputs["Color"],norm.inputs["Color"])
    link(norm.outputs["Normal"],p.inputs["Normal"])
    channels=n.new("ShaderNodeSeparateColor")
    link(packed.outputs["Color"],channels.inputs["Color"])
    link(channels.outputs["Red"],p.inputs["Roughness"])
    ao=n.new("ShaderNodeVertexColor")
    ao.layer_name="COLOR_0"
    rgb=n.new("ShaderNodeSeparateColor")
    link(ao.outputs["Color"],rgb.inputs["Color"])
    shade=n.new("ShaderNodeMath")
    shade.operation="MULTIPLY"
    link(rgb.outputs["Red"],shade.inputs[0])
    link(channels.outputs["Blue"],shade.inputs[1])
    multiply=n.new("ShaderNodeMixRGB")
    multiply.blend_type="MULTIPLY"
    multiply.inputs[0].default_value=.76
    link(col.outputs["Color"],multiply.inputs[1])
    link(shade.outputs[0],multiply.inputs[2])
    obj=n.new("ShaderNodeObjectInfo")
    varied=n.new("ShaderNodeMixRGB")
    varied.blend_type="MULTIPLY"
    varied.inputs[0].default_value=.73
    link(multiply.outputs[0],varied.inputs[1])
    link(obj.outputs["Color"],varied.inputs[2])
    link(varied.outputs[0],p.inputs["Base Color"])
    if name=="leaf":
        p.inputs["Specular IOR Level"].default_value=.23
        translucency=n.new("ShaderNodeBsdfTranslucent")
        link(varied.outputs[0],translucency.inputs[0])
        transmission=n.new("ShaderNodeMath")
        transmission.operation="MULTIPLY"
        transmission.inputs[1].default_value=.43
        link(channels.outputs["Green"],transmission.inputs[0])
        shaded=n.new("ShaderNodeMixShader")
        link(transmission.outputs[0],shaded.inputs[0])
        link(p.outputs[0],shaded.inputs[1])
        link(translucency.outputs[0],shaded.inputs[2])
        alpha=n.new("ShaderNodeMath")
        alpha.operation="GREATER_THAN"
        alpha.inputs[1].default_value=.499999
        link(col.outputs["Alpha"],alpha.inputs[0])
        mix=n.new("ShaderNodeMixShader")
        link(alpha.outputs[0],mix.inputs[0])
        link(n.new("ShaderNodeBsdfTransparent").outputs[0],mix.inputs[1])
        link(shaded.outputs[0],mix.inputs[2])
        link(mix.outputs[0],out.inputs[0])
        m.surface_render_method="DITHERED"
    else:
        p.inputs["Specular IOR Level"].default_value=.28
    MATS[tag]=m
    return m


def gltf_mesh(variant,lod):
    raw=(ASSETS/variant["file"]).read_bytes()
    JSONlen=struct.unpack_from("<I",raw,12)[0]
    doc=json.loads(raw[20:20+JSONlen])
    binary=memoryview(raw)[28+JSONlen:]
    vertices,normals,uv,color,faces,slots=[],[],[],[],[],[]
    materials=[]
    node=next(n for n in doc["nodes"] if n["name"]==f"lod{lod}")
    def access(i):
        a=doc["accessors"][i]
        v=doc["bufferViews"][a["bufferView"]]
        offset=v.get("byteOffset",0)+a.get("byteOffset",0)
        result=array({5126:"f",5123:"H",5121:"B"}[a["componentType"]])
        result.frombytes(binary[offset:offset+v["byteLength"]])
        return result
    for primitive in doc["meshes"][node["mesh"]]["primitives"]:
        mid=primitive["material"]
        materials.append(plant_mat(variant,doc["materials"][mid]["name"]))
        attrs=primitive["attributes"]
        ptr=len(vertices)
        p=access(attrs["POSITION"])
        n=access(attrs["NORMAL"])
        t=access(attrs["TEXCOORD_0"])
        c=access(attrs["COLOR_0"])
        f=access(primitive["indices"])
        vertices.extend((x,-z,y) for x,y,z in zip(p[0::3],p[1::3],p[2::3]))
        normals.extend((x,-z,y) for x,y,z in zip(n[0::3],n[1::3],n[2::3]))
        uv.extend((u,1-v) for u,v in zip(t[0::2],t[1::2]))
        color.extend(a/255 for a in c)
        faces.extend((ptr+a,ptr+b,ptr+c) for a,b,c in zip(f[0::3],f[1::3],f[2::3]))
        slots.extend([len(materials)-1]*(len(f)//3))
    m=bpy.data.meshes.new(f"{variant['name']}_lod{lod}")
    m.from_pydata(vertices,[],faces)
    for mat in materials: m.materials.append(mat)
    for poly,slot in zip(m.polygons,slots):
        poly.material_index=slot
        poly.use_smooth=True
    m.normals_split_custom_set_from_vertices(normals)
    layer=m.uv_layers.new(name="UVMap")
    for i,loop in enumerate(m.loops):
        layer.data[i].uv=uv[loop.vertex_index]
    color_attribute=m.color_attributes.new(name="COLOR_0",type="FLOAT_COLOR",domain="POINT")
    color_attribute.data.foreach_set("color",color)
    m.update()
    return m


def camera(location,target,lens=35):
    data=bpy.data.cameras.new("Camera")
    cam=bpy.data.objects.new("Camera",data)
    SCENE.collection.objects.link(cam)
    cam.location=location
    cam.rotation_euler=(Vector(target)-cam.location).to_track_quat("-Z","Y").to_euler()
    cam.data.lens=lens
    cam.data.clip_end=210
    SCENE.camera=cam
    return cam


def setup(samples,device="HIP",exposure=0.):
    SCENE.render.engine="CYCLES"
    SCENE.cycles.samples=samples
    SCENE.cycles.use_denoising=True
    SCENE.cycles.max_bounces=5
    SCENE.cycles.diffuse_bounces=2
    SCENE.cycles.transparent_max_bounces=22
    SCENE.cycles.volume_bounces=0
    SCENE.render.image_settings.file_format="PNG"
    SCENE.render.image_settings.color_mode="RGB"
    SCENE.render.resolution_percentage=100
    SCENE.view_settings.view_transform="AgX"
    SCENE.view_settings.look="AgX - Medium High Contrast"
    SCENE.view_settings.exposure=exposure
    if device=="HIP":
        try:
            prefs=bpy.context.preferences.addons["cycles"].preferences
            prefs.compute_device_type="HIP"
            prefs.refresh_devices()
            found=False
            for d in prefs.devices:
                d.use=d.type=="HIP"
                found=found or d.use
            if found:
                SCENE.cycles.device="GPU"
            print("Cycles",SCENE.cycles.device,flush=True)
        except Exception as e:
            print("HIP setup:",e,flush=True)
    world=bpy.data.worlds.new("Poly Haven overcast")
    SCENE.world=world
    world.use_nodes=True
    nodes=world.node_tree.nodes
    light=nodes.get("Background")
    light.inputs["Strength"].default_value=1.16
    env=nodes.new("ShaderNodeTexEnvironment")
    env.image=bpy.data.images.load(str(CACHE/"kloofendal_overcast_puresky_2k.hdr"),check_existing=True)
    world.node_tree.links.new(env.outputs["Color"],light.inputs["Color"])


def object_mesh(name,verts,faces,mat=None):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new(name,mesh)
    SCENE.collection.objects.link(obj)
    if mat: mesh.materials.append(mat)
    return obj


def sinuous(y):
    return -.9+3.2*sin(y*.081+.35)+.075*y


def uneven(x,y):
    return .17*sin(y*.22+.78)+.21*sin(y*.082)+.11*sin(x*.68+y*.31)+.09*sin(y*.48-x*.50)


def base_grade(x,y):
    d=x-sinuous(y)
    edge=max(0,abs(d)-1.94)
    bank=(.045 if d<0 else .11)*edge + (.69 if d>0 else .33)*sin(edge*.24)**2
    roadside=min(1,edge*1.4)
    rough=.058*(sin(x*2.6+y*2.1)+.52*sin(y*4.7-x*3.9))*roadside
    track=.022*cos(d*4.7)+.018*sin(y*3.6+d*2.0)
    rut=-.032*exp(-((abs(d)-.94)/.33)**2)
    crest=1.18*exp(-((y-35.)/12.5)**2)
    return uneven(x,y)+bank+rough+(track+rut)*(1-roadside)+crest


POOLS=((6.55,-.91,.27,.73),(9.34,.93,.24,.86),(12.2,-.94,.32,1.46),
       (16.43,.97,.27,1.10),(23.1,-.95,.37,1.62))


def pool_shape(x,y,pool,k):
    yy,d,width,length=pool
    u=(x-sinuous(y)-d)/width
    v=(y-yy)/length
    a=atan2(v,u)
    irregular=1+.09*sin(5*a+k)+.08*cos(3*a-k)+.08*sin(7*a+k*.5)
    return hypot(u,v)/irregular


def pool_waterline(pool):
    y,d,_,_=pool
    return base_grade(sinuous(y)+d,y)-.016


def grade(x,y):
    original=base_grade(x,y)
    for i,pool in enumerate(POOLS):
        cy,_,_,sy=pool
        if abs(y-cy)>sy*1.55:
            continue
        q=pool_shape(x,y,pool,i)
        if q<1.38:
            target=pool_waterline(pool)+(q-1.)*.047
            f=min(1,max(0,(q-1.)/.38))
            f=f*f*(3-2*f)
            original=target*(1-f)+original*f
    return original


def road_materials():
    terrain=bpy.data.materials.new("Wet gravel and forest litter")
    terrain.use_nodes=True
    n=terrain.node_tree.nodes
    link=terrain.node_tree.links.new
    bs=n.get("Principled BSDF")
    bs.inputs["Specular IOR Level"].default_value=.33
    uv=n.new("ShaderNodeTexCoord")
    noise=n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value=4.7
    noise.inputs["Detail"].default_value=4.
    link(uv.outputs["Object"],noise.inputs["Vector"])
    attr=n.new("ShaderNodeVertexColor")
    attr.layer_name="road"
    split=n.new("ShaderNodeSeparateColor")
    link(attr.outputs["Color"],split.inputs[0])
    def maps(stem,scale,colour):
        mapping=n.new("ShaderNodeVectorMath")
        mapping.operation="SCALE"
        mapping.inputs[3].default_value=scale
        link(uv.outputs["Object"],mapping.inputs[0])
        tex={}
        for channel in ("diff","nor_gl","rough"):
            t=texture(n,next(CACHE.glob(f"{stem}_{channel}_2k.*")),linear=channel!="diff")
            link(mapping.outputs[0],t.inputs["Vector"])
            tex[channel]=t.outputs["Color"]
        mix=n.new("ShaderNodeMixRGB")
        mix.blend_type="MULTIPLY"
        mix.inputs[0].default_value=.89
        mix.inputs[2].default_value=(*colour,1.)
        link(tex["diff"],mix.inputs[1])
        tex["diff"]=mix.outputs[0]
        return tex
    forest=maps("forrest_ground_01",.46,(.59,.54,.45))
    bricks=maps("rocky_trail",.74,(.69,.70,.69))
    damp=maps("gravel",.58,(.84,.85,.86))
    litter=maps("forest_ground_04",.62,(.55,.57,.51))
    def mix(a,b,factor):
        m=n.new("ShaderNodeMixRGB")
        if hasattr(factor,"node"):
            link(factor,m.inputs[0])
        else:
            m.inputs[0].default_value=factor
        link(a,m.inputs[1])
        link(b,m.inputs[2])
        return m.outputs[0]
    patch=n.new("ShaderNodeTexNoise")
    patch.inputs["Scale"].default_value=1.18
    patch.inputs["Detail"].default_value=2.3
    link(uv.outputs["Object"],patch.inputs["Vector"])
    blotch=n.new("ShaderNodeMapRange")
    blotch.inputs["From Min"].default_value=.33
    blotch.inputs["From Max"].default_value=.68
    link(patch.outputs["Fac"],blotch.inputs[0])
    stone=n.new("ShaderNodeMapRange")
    stone.inputs["To Min"].default_value=.18
    stone.inputs["To Max"].default_value=.83
    link(split.outputs["Green"],stone.inputs[0])
    gravel={k:mix(bricks[k],damp[k],stone.outputs[0]) for k in bricks}
    forest_mix={k:mix(forest[k],litter[k],blotch.outputs[0]) for k in forest}
    colour=mix(forest_mix["diff"],gravel["diff"],split.outputs["Red"])
    track=n.new("ShaderNodeMixRGB")
    track.blend_type="MULTIPLY"
    track.inputs[2].default_value=(.42,.43,.38,1.)
    link(split.outputs["Blue"],track.inputs[0])
    link(colour,track.inputs[1])
    link(track.outputs[0],bs.inputs["Base Color"])
    rough=mix(forest_mix["rough"],gravel["rough"],split.outputs["Red"])
    moisture=n.new("ShaderNodeMapRange")
    moisture.inputs["To Min"].default_value=.16
    moisture.inputs["To Max"].default_value=.65
    link(rough,moisture.inputs[0])
    link(moisture.outputs[0],bs.inputs["Roughness"])
    norm=n.new("ShaderNodeNormalMap")
    norm.uv_map="GroundUV"
    norm.inputs["Strength"].default_value=.81
    link(mix(forest_mix["nor_gl"],gravel["nor_gl"],split.outputs["Red"]),norm.inputs["Color"])
    bump=n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value=.27
    bump.inputs["Distance"].default_value=.029
    link(norm.outputs[0],bump.inputs["Normal"])
    link(noise.outputs["Fac"],bump.inputs["Height"])
    link(bump.outputs[0],bs.inputs["Normal"])
    return terrain


def terrain():
    num=396
    step=60./(num-1)
    verts,faces,colours=[],[],[]
    for i in range(num):
        y=i*step-3.
        for j in range(num):
            x=(j-(num-1)*.5)*step+4.
            z=grade(x,y)
            d=x-sinuous(y)
            ragged=.23*sin(y*2.8)+.16*cos(x*3.4+y*1.3)
            road=min(1.,max(0.,(2.33-abs(d)+ragged)*1.67))
            rut=exp(-((abs(d)-.94)/.30)**2)
            sheen=((.05+.07*cos(y*1.63+x*1.70))+.13*exp(-abs(d)*1.25)+.21*rut)*road
            verts.append((x,y,z))
            wet=0.
            for k,pool in enumerate(POOLS):
                if abs(y-pool[0])<pool[3]*2.:
                    q=pool_shape(x,y,pool,k)
                    wet=max(wet,min(.92,.92*max(0,1.75-q)/.70))
            colours.extend((road,max(0.,sheen),wet,1))
            if i and j:
                k=(i-1)*num+j-1
                faces.append((k,k+1,k+num+1,k+num))
    g=object_mesh("60 m forest test terrain",verts,faces,road_materials())
    uv=g.data.uv_layers.new(name="GroundUV")
    for face in g.data.polygons: face.use_smooth=True
    for i,loop in enumerate(g.data.loops):
        x,y,_=verts[loop.vertex_index]
        uv.data[i].uv=(x*.5,y*.5)
    cc=g.data.color_attributes.new(name="road",type="FLOAT_COLOR",domain="POINT")
    cc.data.foreach_set("color",colours)


def puddles():
    mat=bpy.data.materials.new("Shallow standing water")
    mat.use_nodes=True
    p=mat.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=(.074,.065,.050,1.)
    p.inputs["Roughness"].default_value=.117
    p.inputs["Coat Weight"].default_value=.41
    p.inputs["IOR"].default_value=1.33
    n=mat.node_tree.nodes
    link=mat.node_tree.links.new
    noise=n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value=124
    noise.inputs["Detail"].default_value=1.
    obj=n.new("ShaderNodeTexCoord")
    link(obj.outputs["Object"],noise.inputs[0])
    bump=n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value=.15
    bump.inputs["Distance"].default_value=.009
    link(noise.outputs["Fac"],bump.inputs["Height"])
    link(bump.outputs[0],p.inputs["Normal"])
    for k,pool in enumerate(POOLS):
        y,offset,sx,sy=pool
        z=pool_waterline(pool)+.003
        verts=[]
        for i in range(44):
            a=tau*i/44
            # Extend below the sloped shoreline to let the terrain trim the water.
            f=1.18*(1+.09*sin(5*a+k)+.08*cos(3*a-k)+.08*sin(7*a+k*.5))
            yy=y+sy*sin(a)*f
            xx=sinuous(yy)+offset+sx*cos(a)*f
            verts.append((xx,yy,z))
        verts.append((sinuous(y)+offset,y,z))
        faces=[(44,i,(i+1)%44) for i in range(44)]
        object_mesh(f"Puddle {k+1}",verts,faces,mat)


def fog():
    m=bpy.data.materials.new("Mist")
    m.use_nodes=True
    n=m.node_tree.nodes
    out=n.get("Material Output")
    vol=n.new("ShaderNodeVolumeScatter")
    vol.inputs["Color"].default_value=(.68,.75,.84,1.)
    vol.inputs["Anisotropy"].default_value=.12
    geo=n.new("ShaderNodeNewGeometry")
    xyz=n.new("ShaderNodeSeparateXYZ")
    m.node_tree.links.new(geo.outputs["Position"],xyz.inputs[0])
    gradient=n.new("ShaderNodeMapRange")
    gradient.clamp=True
    gradient.inputs["From Min"].default_value=3.
    gradient.inputs["From Max"].default_value=46.
    gradient.inputs["To Min"].default_value=.002
    gradient.inputs["To Max"].default_value=.026
    m.node_tree.links.new(xyz.outputs["Y"],gradient.inputs[0])
    m.node_tree.links.new(gradient.outputs[0],vol.inputs["Density"])
    m.node_tree.links.new(vol.outputs[0],out.inputs["Volume"])
    n.remove(n.get("Principled BSDF"))
    bpy.ops.mesh.primitive_cube_add(size=1,location=(4.,28.,7.))
    obj=bpy.context.object
    obj.name="Low glen haze"
    obj.scale=(61.,62.,21.)
    obj.data.materials.append(m)


def forest(variants):
    terrain()
    puddles()
    fog()
    meshes={}
    rng=random.Random(735681)
    p=defaultdict(list)
    for name,v in variants.items():
        p[v["kind"]].append(name)
    def place(names,x,y,scale=1.,angle=None,lod=None,above=0.):
        names=[n for n in names if n in variants]
        if not names:
            return
        name=rng.choice(names)
        v=variants[name]
        if lod is None:
            dist=hypot(x-sinuous(0),y)
            lod=int(dist>(28 if v["kind"]=="tree" else 12))
        identifier=(name,lod)
        if identifier not in meshes:
            meshes[identifier]=gltf_mesh(v,lod)
        ob=bpy.data.objects.new(name,meshes[identifier])
        SCENE.collection.objects.link(ob)
        ob.location=(x,y,grade(x,y)+above)
        factor=scale*rng.uniform(.84,1.16)
        ob.scale=(factor,factor,factor)
        ob.rotation_euler[2]=rng.random()*tau if angle is None else angle
        if v["kind"]=="tree" and name.startswith(("spruce_","scots_pine_")):
            # Root flares settle into the uneven banks while boles stay upright.
            rim=min(grade(x+.56,y),grade(x-.56,y),grade(x,y+.56),grade(x,y-.56))
            ob.location.z=min(ob.location.z,rim)-.23*factor
        if v["kind"] in ("stump","log","debris"):
            dx=(grade(x+.25,y)-grade(x-.25,y))*2.
            dy=(grade(x,y+.25)-grade(x,y-.25))*2.
            ob.rotation_euler[0]=dy
            ob.rotation_euler[1]=-dx
            ob.location.z-=.088 if v["kind"]=="stump" else (.054 if v["kind"]=="log" else .029)
        shade=rng.uniform(.83,1.12)
        ob.color=(shade*rng.uniform(.94,1.06),shade,shade*rng.uniform(.87,1.03),1.)
    spruce=[n for n in p["tree"] if n.startswith("spruce_")]
    pine=[n for n in p["tree"] if n.startswith("scots_pine_")]
    birch=[n for n in p["tree"] if n.startswith("glen_birch_")]
    trees=[(-3.9,3.5,spruce,1.05),(-6.1,6.0,spruce,1.12),(-1.8,10.3,pine,1.04),
           (-4.0,13.1,spruce,1.10),(5.2,2.2,birch,.90),(5.65,7.8,spruce,1.1),
           (6.66,14.0,birch,1.1),(8.7,18.0,birch,1.0),(11.3,22.0,pine,1.0),
           (5.4,24.6,spruce,1.06),(10.7,9.0,spruce,1.1)]
    known=[(x,y) for x,y,_,_ in trees]
    for x,y,names,scale in trees:
        place(names,x,y,scale,lod=0)
    for row in range(17):
        y0=1.6+row*3.28
        for col in range(17):
            x=-23.6+col*3.35+rng.uniform(-.89,.89)
            y=y0+rng.uniform(-.89,.89)
            d=x-sinuous(y)
            if abs(d)<2.68 or any(hypot(x-a,y-b)<2.4 for a,b in known) or rng.random()<.14:
                continue
            if x>7 and y<18 and rng.random()<.79:
                continue
            names=spruce if rng.random()<.81 else pine+birch
            place(names,x,y,rng.uniform(.80,1.18))
    for i in range(64):
        x=rng.uniform(-23,30)
        y=rng.uniform(46,56.5)
        if abs(x-sinuous(y))>2.55:
            place(spruce,x,y,rng.uniform(.72,1.14),lod=1)
    for i in range(59):
        y=rng.uniform(32.,56.5)
        x=rng.choice((-1,1))*rng.uniform(13.5,25.5)+4.
        if abs(x-sinuous(y))>3.2:
            place(p["sapling"],x,y,rng.uniform(.80,1.32),lod=1)
    for i in range(47):
        y=rng.uniform(.9,55)
        x=sinuous(y)+rng.choice((-1,1))*rng.uniform(3.,11.)
        if all(hypot(x-a,y-b)>1.2 for a,b in known):
            place(p["sapling"],x,y,rng.uniform(.55,1.02))
    for i in range(660):
        y=rng.uniform(.10,52.0)
        d=rng.choice((-1,1))*rng.uniform(2.23,11.)
        x=sinuous(y)+d
        patch=.5+.5*sin(y*1.21+x*.51)*cos(y*.72-x*1.42)
        if abs(d)>3.8 and rng.random()>patch+.18:
            continue
        for j in range(3 if y<17 else 2):
            leaf_type=rng.choices(("grass","cover","fern","bush"),(60,23,12,5))[0]
            names=p[leaf_type]
            if leaf_type=="fern" and rng.random()<.85:
                names=["bracken_rust"]
            if x>sinuous(y) and 4<y<10 and rng.random()<.2:
                names=p["fern"]
            place(names,x+rng.uniform(-.24,.25),y+rng.uniform(-.62,.62),rng.uniform(.57,1.25))
    for d,y,names,s in [(-3.41,5.5,p["stump"],1.22),(-4.8,8.65,p["log"],1.10),(3.35,3.7,p["stump"],1.12),
                          (3.85,6.05,p["log"],1.1),(2.52,2.9,p["fern"],1.3),(-2.91,4.30,p["fern"],1.5),
                          (3.85,10.23,p["debris"],1.04),(-4.1,11.41,p["log"],1.02)]:
        place(names,sinuous(y)+d,y,s,angle=.65 if names==p["log"] else None,lod=0)
    for _ in range(20):
        y=rng.uniform(3,54)
        x=sinuous(y)+rng.choice((-1,1))*rng.uniform(2.65,17)
        place(p[rng.choice(("debris","log","debris","stump"))],x,y,.82)
    patches=[(-3.6,7.4),(-4.4,15.8),(-6.1,21.),(-3.5,25.),(3.3,6.3),
             (4.6,11.1),(3.8,17.9),(3.1,24.),(4.9,27.3),(-5.0,36.1)]
    for shift,centre in patches:
        for i in range(31 if centre<19 else 21):
            y=centre+rng.uniform(-2.25,2.25)
            x=sinuous(y)+shift+rng.uniform(-.74,.74)
            names=["bracken_rust"] if i%3 else p["fern"]+p["bush"]
            place(names,x,y,rng.uniform(.49,1.02))
            if i%2:
                place(p["cover"],x+.15,y+.2,rng.uniform(.61,1.19))
    for d,y,s in ((-2.51,2.05,1.14),(-2.68,3.10,1.19),(-2.88,3.65,1.04),
                  (2.61,3.4,1.14),(2.45,4.95,1.15),(2.93,5.54,1.05),
                  (2.7,8.6,1.17),(-2.9,8.3,1.22),(-2.57,10.1,1.09)):
        place(["bracken_rust"],sinuous(y)+d,y,s,lod=0)
    for d,y,s in ((-3.14,4.0,.67),(-4.65,5.55,.72),(-4.52,13.2,.89),(3.57,11.1,.69)):
        place(p["sapling"],sinuous(y)+d,y,s,lod=0)
    for y in (1.45,2.1,2.6,3.32,4.8):
        for side in (-1,1):
            for i in range(6):
                yy=y+rng.uniform(-.14,.14)
                x=sinuous(yy)+side*rng.uniform(2.0,2.62)
                place(p["grass"],x,yy,rng.uniform(.54,1.23),lod=0)


def load_variants():
    return {v["name"]:v for v in json.loads((ASSETS/"plants.json").read_text())["variants"]}


def frame(path,w,h):
    path.parent.mkdir(parents=True,exist_ok=True)
    SCENE.render.resolution_x=w
    SCENE.render.resolution_y=h
    tmp=path.with_name(f".{path.stem}.new.png")
    SCENE.render.filepath=str(tmp)
    bpy.ops.render.render(write_still=True)
    tmp.replace(path)


def scene(mode,device):
    variants={n:v for n,v in load_variants().items() if "glen" in v["places"]}
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    setup(52 if mode=="full" else 18,device,.60)
    forest(variants)
    x=sinuous(.05)+.66
    y=.05
    cam=camera((x,y,grade(x,y)+1.2),(sinuous(19)-1.75,19,2.88),31)
    cam.data.dof.use_dof=True
    cam.data.dof.focus_distance=11.4
    cam.data.dof.aperture_fstop=7.1
    frame(RENDERS/("glen_forest_edge.png" if mode=="full" else "glen_workprint.png"),
          1920 if mode=="full" else 960,1080 if mode=="full" else 540)
    if mode=="full":
        y=3.1
        x=sinuous(y)+1.17
        cam.location=(x,y,grade(x,y)+1.2)
        target=Vector((sinuous(8)-3.25,8,1.36))
        cam.rotation_euler=(target-cam.location).to_track_quat("-Z","Y").to_euler()
        cam.data.lens=38
        cam.data.dof.focus_distance=6.3
        cam.data.dof.aperture_fstop=5.6
        frame(RENDERS/"glen_verge_detail.png",1920,1080)


def sheets(device,places):
    variants=load_variants()
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    setup(9,device,.20)
    floor_mat=bpy.data.materials.new("Neutral ground")
    floor_mat.diffuse_color=(.13,.13,.13,1.)
    floor=object_mesh("Ground",((-100,-100,0),(100,-100,0),(100,100,0),(-100,100,0)),[(0,1,2,3)],floor_mat)
    cam=camera((0,-2,1),(0,0,.8),38)
    for name,v in variants.items():
        if places and not any(p in places for p in v["places"]):
            continue
        result=RENDERS/f"{name}.png"
        if result.exists():
            continue
        im=[]
        heights=(2,25,70)
        h=v["height"]
        span=max(h,v["crownRadius"]*.92)
        for lod,dist in enumerate(heights):
            mesh=gltf_mesh(v,lod)
            ob=bpy.data.objects.new(name,mesh)
            SCENE.collection.objects.link(ob)
            # Small assets are shown at native distance with a longer lens so
            # foliage coverage remains visible. Trees show the 2 m trunk crop.
            height=min(max(.36,h*.41),1.45) if lod==0 else h*.48
            cam.location=(dist*.48,-dist*.88,height)
            cam.rotation_euler=(Vector((0,0,height if lod==0 and h>3 else h*.48))-cam.location).to_track_quat("-Z","Y").to_euler()
            cam.data.lens=36.0 if h>3 else min(180,max(34,dist*29/(span*1.7)))
            full=CACHE/"sheet_parts"/f"{name}-{lod}.png"
            frame(full,420,400)
            loaded=bpy.data.images.load(str(full),check_existing=False)
            px=array("f",[0.])*(420*400*4)
            loaded.pixels.foreach_get(px)
            im.append(px)
            bpy.data.images.remove(loaded)
            bpy.data.objects.remove(ob,do_unlink=True)
            bpy.data.meshes.remove(mesh)
            full.unlink()
        combined=bpy.data.images.new(name,width=1260,height=400,alpha=False)
        joined=array("f")
        for y in range(400):
            for view in im:
                joined.extend(view[y*1680:(y+1)*1680])
        combined.pixels.foreach_set(joined)
        combined.filepath_raw=str(result)
        combined.file_format="PNG"
        combined.save()
        bpy.data.images.remove(combined)
        print(f"Sheet {name}",flush=True)


if __name__=="__main__":
    args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    mode=args[0] if args else "draft"
    device=args[1] if len(args)>1 else "HIP"
    if mode=="sheets":
        sheets(device,args[2:])
    else:
        scene(mode,device)
