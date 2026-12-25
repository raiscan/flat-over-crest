"""Run a script of this folder that only computes (design, outlines) without Blender: python3 tools/plain.py lines.py
Any Python with numpy will do; Blender's modules are replaced by hollow stand-ins, so nothing that builds a mesh works here."""
import sys, types


class V(tuple):
    def __new__(c, *a): return tuple.__new__(c, a[0] if len(a) == 1 else a)
    x = property(lambda s: s[0]); y = property(lambda s: s[1]); z = property(lambda s: s[2])


class Any_:
    def __getattr__(s, k): return Any_()
    def __call__(s, *a, **k): return Any_()
    def __mul__(s, o): return s
    __matmul__ = __rmul__ = __add__ = __sub__ = __mul__


for n in ('bpy', 'bmesh', 'mathutils', 'mathutils.bvhtree', 'mathutils.interpolate', 'mathutils.geometry'):
    m = types.ModuleType(n); m.__getattr__ = lambda k: V if k == 'Vector' else Any_(); sys.modules[n] = m


if __name__ == '__main__':
    import runpy
    sys.dont_write_bytecode = True; f = sys.argv[1]; sys.argv = sys.argv[1:]; runpy.run_path(f, run_name='__main__')
