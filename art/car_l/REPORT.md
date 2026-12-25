# Lambkin The Bull: report

Written by `tools/report.py` after a build.

| file | triangles | size | |
| --- | --- | --- | --- |
| `car.glb` | 229,445 | 7.87 MB | 25,217 of them the horse, 4,160 the rope |
| `car_lod1.glb` | 60,477 | 2.63 MB | 6,898 of them the horse, 1,200 the rope |
| `car_lod2.glb` | 12,774 | 0.72 MB | 1,180 of them the horse, 212 the rope |
| `car_proxy.glb` | 592 | 0.03 MB | without horse and rope |
| `tex/` | | 2.66 MB | |
| all | | 13.90 MB | |

- Check (`tools/check.sh`): RESULT all well
- Eye (game axes): [0.0, 1.72, 0.62]
- Exhaust mouths: [[-0.31, 1.98, -0.42], [0.31, 1.98, -0.42]]
- Head lamps: [[-0.4, 1.02, -1.563], [0.4, 1.02, -1.563]]; driving lamps: [[-0.33, 1.985, 1.05], [-0.11, 1.985, 1.05], [0.11, 1.985, 1.05], [0.33, 1.985, 1.05]]
- Brake lamps: [[0.8, 1.3123, 1.7219], [-0.8, 1.3123, 1.7219]]
- Hook: [0.0, 0.46, 1.8]; horse at rest: [0.0, 0.4, 3.7]; its ring, from its own origin: [0.0, 0.1, -0.44]; rope: 8 pieces of 0.22 m
- Smallest air round the tyres, straight and at 33 degrees (only below 90 mm): front at rest 60 mm, front pushed up 6 cm 60 mm, rear at rest 61 mm, rear pushed up 6 cm 54 mm
- Works colours: `#1d1b1e`, `#b8321f`, `#f0a21e`
- Nodes 31, materials with pictures: 8
- Driver: view: free 80 %; the road straight ahead is 68 % free

## Triangles per part (full model)

body 76,404, bonnet 3,850, bumper_F 11,020, wing 5,600, mirror_R 1,132, fan 910, lid_L 590, lid_R 590, interior 8,946, steering_wheel 1,870, hands 4,756, needle_rpm 100, needle_speed 100, wheel_FL 8,514, wheel_FR 8,514, wheel_RL 11,076, wheel_RR 11,076, caliper_FL 488, caliper_FR 488, crew_driver 11,214, crew_codriver 11,582, underbody 21,248, horse 25,217, rope_0 1,010, rope_1 338, rope_2 338, rope_3 338, rope_4 338, rope_5 338, rope_6 338, rope_7 1,122

