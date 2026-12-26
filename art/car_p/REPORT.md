# Hollbach Teatime: report

Written by `tools/report.py` after a build.

| file | triangles | size |
| --- | --- | --- |
| `car.glb` | 194,796 | 5.51 MB |
| `car_lod1.glb` | 36,458 | 1.36 MB |
| `car_lod2.glb` | 12,112 | 0.61 MB |
| `car_proxy.glb` | 380 | 0.02 MB |
| `tex/` | | 1.33 MB |
| all | | 8.83 MB |

- Check (`tools/check.sh`): RESULT all well
- Eye (game axes): [0.36, 1.085, 0.15]
- Exhaust: [[-0.46, 0.27, 2.055], [0.46, 0.27, 2.055]]
- Head lamps: [[-0.6348, 0.6569, -1.9065], [0.6348, 0.6569, -1.9065]]; driving lamps (in `pods`): [[-0.1656, 0.4049, -2.1563], [-0.2815, 0.4048, -2.1523], [0.2815, 0.4048, -2.1523], [0.1656, 0.4049, -2.1563]]
- Brake lamps: [[-0.6311, 0.7693, 1.8815], [0.6311, 0.7693, 1.8815]]
- Works colours: `#f1efe8`, `#c8201e`, `#2a2c31`
- Spoiler: node `spoiler`, rises 104 mm and turns 6.3 degrees; the game does it (`src/gfx/popup.ts`)
- Smallest air round the tyres, straight and at 33 degrees (only below 90 mm; the 19 mm in front is the steering rod, which moves with the wheel): front at rest 19 mm, front pushed up 0 mm, rear at rest 60 mm, rear pushed up 0 mm
- Nodes that make a rally car of it and can each be left off (nothing else is shaded by them): `pods`, `vent`, `cage`, `flap_FL`, `flap_FR`, `flap_RL`, `flap_RR`, `crew_driver`, `crew_codriver`, `lplate_F`, `lplate_R`; 17,718 triangles together
- nodes 40; materials with pictures: 8
- Driver: view: free 31 %; the road straight ahead is 64 % free

## Triangles per part (full model)

body 28,293, bonnet 8,456, bootlid 7,845, door_FL 5,917, door_FR 5,917, bumper_F 9,085, bumper_R 3,511, mirror_L 958, mirror_R 958, spoiler 2,950, glass 5,493, lamps 9,132, lamps_glass 3,972, interior 36,319, steering_wheel 3,832, hands 4,876, needle_rpm 116, needle_speed 116, wheel_FL 8,144, wheel_FR 8,144, wheel_RL 8,144, wheel_RR 8,144, caliper_FL 248, caliper_FR 248, caliper_RL 248, caliper_RR 248, wiper_L 444, wiper_R 444, underbody 4,876, crew_driver 2,468, crew_codriver 2,480, lplate_F 544, lplate_R 544, pods 4,496, vent 216, cage 6,106, flap_FL 216, flap_FR 216, flap_RL 216, flap_RR 216

