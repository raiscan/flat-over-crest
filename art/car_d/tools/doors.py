"""opens the scissor doors with the axis and angle from car.json and takes a picture; then the proxy over the car"""
import sys, os, json, math
sys.argv = [sys.argv[0], '--', '--none']
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, H)
import render_set as R, rend, bpy
from mathutils import Matrix, Vector
S = json.load(open(H + '/out/car.json'))['scissor']; print('SCISSOR', S)
rend.setup_cycles(24, 1150, 648); R.lookdev(R.SCHEME); rend.ground(color=(.3, .3, .31, 1), rough=.5); rend.world_hdri('studio_small_08_2k.hdr', 1.0, 1.2)
conv = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))          # game axes to Blender axes
for nm in ('door_FL', 'door_FR'):
    d = S.get(nm, S); ax = conv @ Vector(d['axis']); at = conv @ Vector(d['pivot']) if 'pivot' in d else None
    q = Matrix.Rotation(d['angle'], 4, ax)
    for ob in [R.OBJ[nm]] + [R.OBJ[c] for c in d['carries']]:
        ob.rotation_mode = 'QUATERNION'; ob.matrix_world = Matrix.Translation(at) @ q @ Matrix.Translation(-at) @ ob.matrix_world
os.makedirs(H + '/work/open', exist_ok=True)
rend.render(rend.camera((-4.6, 5.6, 1.8), (0, 0, .9), 48, 'o'), H + '/work/open/doors.png')
rend.render(rend.camera((3.9, -3.2, 1.7), (.4, .1, .9), 44, 'p'), H + '/work/open/doors2.png')
