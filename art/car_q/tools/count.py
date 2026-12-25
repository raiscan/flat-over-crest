"""blender -b --python tools/count.py : where the triangles go, by the function that made them"""
import bpy, sys, os, collections, traceback
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, HERE); bpy.ops.wm.read_factory_settings(use_empty=True)
import builder
C = collections.Counter(); old = builder.MB.done
def done(s, *a, **k):
    n = sum(len(f.verts) - 2 for f in s.bm.faces)
    for fr in reversed(traceback.extract_stack()):
        if os.path.basename(fr.filename) not in ('builder.py', 'count.py', 'kit.py'): C[(os.path.basename(fr.filename)[:-3], fr.name, s.node)] += n; break
    return old(s, *a, **k)
builder.MB.done = done
import body, parts, interior; body.build_body(); parts.build_all(); interior.build_all()
[print('%6d %s.%s -> %s' % (k, *n)) for n, k in C.most_common(50)]
