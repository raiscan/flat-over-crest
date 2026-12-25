# Honcho Citizen: report

Written by `tools/report.py` after a build.

| file | triangles | size |
| --- | --- | --- |
| `car.glb` | 216,122 | 5.92 MB |
| `car_lod1.glb` | 60,465 | 2.04 MB |
| `car_lod2.glb` | 12,771 | 0.63 MB |
| `car_proxy.glb` | 380 | 0.03 MB |
| `tex/` | | 1.39 MB |
| all | | 10.00 MB |

- Check (`tools/check.sh`): RESULT all well
- Eye (game axes): [0.355, 1.09, 0.19]
- Exhaust: [[0.47, 0.24, 2.09]]
- Head lamps: [[-0.5449, 0.6259, -1.9425], [0.5449, 0.6259, -1.9425]]; driving lamps (in `pods`): [[-0.3, 0.366, -2.0737], [0.3, 0.366, -2.0737]]
- Brake lamps: [[-0.7054, 0.7721, 1.9171], [0.7054, 0.7721, 1.9171]]
- Works colours: `#f1efe6`, `#c3221f`, `#23242a`
- Smallest air round the tyres, straight and at 33 degrees (only below 90 mm): front at rest 17 mm, front pushed up 0 mm, rear at rest 40 mm, rear pushed up 2 mm
- Nodes that make a rally car of it and can each be left off (nothing else is shaded by them): `wing`, `pods`, `vent`, `cage`, `flap_FL`, `flap_FR`, `flap_RL`, `flap_RR`, `crew_driver`, `crew_codriver`, `lplate_F`, `lplate_R`; 16,904 triangles together
- nodes 40; materials with pictures: 8
- Driver: view: free 41 %; the road straight ahead is 78 % free

## Triangles per part (full model)

body 48,712, bonnet 9,220, bootlid 7,508, door_FL 5,234, door_FR 5,229, bumper_F 5,705, bumper_R 3,800, mirror_L 784, mirror_R 784, glass 6,196, lamps 11,086, lamps_glass 6,762, interior 35,846, steering_wheel 4,684, hands 4,872, needle_rpm 116, needle_speed 116, wheel_FL 9,066, wheel_FR 9,066, wheel_RL 9,066, wheel_RR 9,066, caliper_FL 248, caliper_FR 248, caliper_RL 248, caliper_RR 248, wiper_L 444, wiper_R 444, underbody 4,420, crew_driver 2,468, crew_codriver 2,480, lplate_F 544, lplate_R 544, wing 1,116, pods 3,608, vent 216, cage 5,064, flap_FL 216, flap_FR 216, flap_RL 216, flap_RR 216

