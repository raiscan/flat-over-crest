"""New cabin and doors into the finished car; every other node stays as it is, byte for byte.
   python3 art/car_d/tools/splice.py base.glb new.glb out.glb"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'cockpit'))
import splice as S
S.CABIN = ('interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed', 'crew_driver', 'crew_codriver', 'door_FL', 'door_FR')
S.splice(*sys.argv[1:4])
