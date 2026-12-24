"""blender -b --python shape_quick.py -- out.png [zebra] views...   bare surfaces, seconds, no queue"""
import bpy, sys, os, math, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np, masters, quick, design as D
A = sys.argv[sys.argv.index('--') + 1:]; t0 = time.time()
low = masters.make_low(); gh = masters.make_gh(low); print('surfaces %.1fs' % (time.time() - t0))
def paint(ob, c):
    V, T, N, C = quick.of(ob, c); Q = V[T].mean(1); r = np.hypot(np.abs(Q[:, 1]) - D.YW, Q[:, 2] - D.ZW); hole = (r < D.RA) & (np.abs(Q[:, 0]) > .72) & (Q[:, 2] < .8); C = C.copy(); T, C, Q = T[~hole], C[~hole], Q[~hole]
    if ob is gh:        # glass, pillar and slats drawn on
        P0, P1, tg, _ = masters.GEN['pillar']; a = Q.copy(); a[:, 0] = np.abs(a[:, 0]); d = (a - np.array(P0)) @ np.array(tg); wall = np.abs(N[T[:, 0]][:, 2]) < .985
        rz = D.roof_z(a[:, 0], a[:, 1]); edge = np.zeros(len(Q), bool); ua = np.zeros(len(ob.data.vertices)); ub = ua.copy(); ob.data.attributes['ub'].data.foreach_get('value', ub); vi = np.zeros(len(ob.data.loops), int); ob.data.loops.foreach_get('vertex_index', vi); b = ub[vi][T].mean(1)
        gl = (b > .030) & (((d < 0) & (a[:, 1] > -.14)) | ((d > 0) & (Q[:, 2] > D.BELT(Q[:, 1])) & (Q[:, 1] > -.62) & (Q[:, 1] < .7))); C[gl] = (.02, .028, .03)
        C[(b > .0) & (np.abs(d) < .02) & (a[:, 1] > -.14)] = (.008, .008, .008); C[(b < 0) & (a[:, 0] < .43) & (Q[:, 1] < -.52) & (Q[:, 1] > -1.55)] = (.01, .01, .01)
    return V, T, N, C
parts = [paint(low, (.62, .60, .57)), paint(gh, (.62, .60, .57))]
for sx in (-1, 1):
    for sy in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(radius=D.RT, depth=.21 if sy > 0 else D.TWR, vertices=64, location=(sx * D.XW, sy * D.YW, D.ZW), rotation=(0, math.pi / 2, 0)); w = bpy.context.active_object; w.data.shade_flat(); bpy.context.view_layer.update(); parts.append(quick.of(w, (.02, .02, .02)))
        bpy.ops.mesh.primitive_cylinder_add(radius=.195, depth=.214 if sy > 0 else D.TWR + .004, vertices=48, location=(sx * D.XW, sy * D.YW, D.ZW), rotation=(0, math.pi / 2, 0)); w = bpy.context.active_object; w.data.shade_flat(); bpy.context.view_layer.update(); parts.append(quick.of(w, (.45, .30, .12)))
for sy in (-1, 1):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, sy * D.YW, .40), scale=(1.12, .74, .38)); w = bpy.context.active_object; bpy.context.view_layer.update(); parts.append(quick.of(w, (.012, .012, .012)))
m = 'zebra' if 'zebra' in A else 'clay'; quick.sheet(parts, [a for a in A[1:] if a != 'zebra'], A[0], m); print('done %.1fs' % (time.time() - t0))
