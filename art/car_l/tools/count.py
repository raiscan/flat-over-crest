"""blender -b --python tools/count.py : where the triangles go, by the line that made them"""
import bpy, sys, os, collections, traceback
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, HERE); bpy.ops.wm.read_factory_settings(use_empty=True)
import builder
C = collections.Counter(); old = builder.MB.adopt
def adopt(s, *a, **k):
    r = old(s, *a, **k); n = sum(len(f.verts) - 2 for f in r)
    for fr in reversed(traceback.extract_stack()):
        if os.path.basename(fr.filename) not in ('builder.py', 'count.py', 'kit.py') and fr.name not in ('add_mesh', 'links'): C[(os.path.basename(fr.filename)[:-3], fr.name, fr.lineno, s.tier)] += n; break
    return r
builder.MB.adopt = adopt
import assembly; assembly.make(); F = collections.Counter()
for (f, n, l, t), k in C.items(): F[(f, n)] += k
print('by function'); [print('%6d %s.%s' % (k, *n)) for n, k in F.most_common(34)]
print('by line'); [print('%6d %s.%s:%d tier %d' % (k, *n)) for n, k in C.most_common(60)]
