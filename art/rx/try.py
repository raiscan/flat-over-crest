"""A quick look at one car while it is being made, in Blender: builds its parts without shades, levels or checks, says how far it gets, and saves work/quick.glb. FOC_CAR=<folder> blender -b --python art/rx/try.py"""
import os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, '..', 'car_p')); sys.argv.append('--') if '--' not in sys.argv else None
import build, body
was = body.assemble
def assemble(n, o=(0, 0, 0)): print('node', n, len(body.PARTS.get(n, [])), sum(len(m.polygons) for m in body.PARTS.get(n, [])), flush=True); return was(n, o)
body.assemble = assemble; objs = build.objects(); build.info(); print('triangles', {n: build.tri_count(o) for n, o in objs.items()}, sum(build.tri_count(o) for o in objs.values()), flush=True); build.QUICK = True; build.vertex_colours(objs); build.export(objs, os.path.join(os.environ['FOC_CAR'], 'work', 'quick.glb'))
