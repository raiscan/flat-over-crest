"""Small maths and mesh helpers (from art/car_a)."""
import bpy, math, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cockpit'))                # kit.py: gloves, dials, needles, shared by all cars


def sstep(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0.0, 1.0); return t * t * t * (t * (6 * t - 15) + 10)


def get_mat(name): return bpy.data.materials.get(name) or bpy.data.materials.new(name)
def tri_count(ob): return sum(len(p.vertices) - 2 for p in ob.data.polygons)
