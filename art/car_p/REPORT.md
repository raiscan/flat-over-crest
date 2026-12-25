# Hollbach Teatime: report

Written by `tools/report.py` after a build.

| file | triangles | size |
| --- | --- | --- |
| `car.glb` | 177,891 | 5.14 MB |
| `car_lod1.glb` | 36,463 | 1.37 MB |
| `car_lod2.glb` | 12,111 | 0.61 MB |
| `car_proxy.glb` | 380 | 0.02 MB |
| `tex/` | | 1.33 MB |
| all | | 8.48 MB |

- Check (`tools/check.sh`): RESULT all well
- Eye (game axes): [0.36, 1.085, 0.15]
- Exhaust: [[-0.46, 0.27, 2.085], [0.46, 0.27, 2.085]]
- Head lamps: [[-0.6218, 0.6558, -1.8455], [0.6218, 0.6558, -1.8455]]; driving lamps (in `pods`): [[-0.2601, 0.4035, -2.1011], [-0.3759, 0.4036, -2.0935], [0.3759, 0.4036, -2.0935], [0.2601, 0.4035, -2.1011]]
- Brake lamps: [[-0.6755, 0.6692, 1.8932], [0.6755, 0.6692, 1.8932]]
- Works colours: `#f1efe8`, `#c8201e`, `#2a2c31`
- Spoiler: node `spoiler`, rises 104 mm and turns 6.3 degrees; the game does it (`src/gfx/popup.ts`)
- Smallest air round the tyres, straight and at 33 degrees (only below 90 mm; the 19 mm in front is the steering rod, which moves with the wheel): front at rest 19 mm, front pushed up 1 mm, rear at rest 59 mm, rear pushed up 11 mm
- Nodes that make a rally car of it and can each be left off (nothing else is shaded by them): `pods`, `vent`, `cage`, `flap_FL`, `flap_FR`, `flap_RL`, `flap_RR`, `crew_driver`, `crew_codriver`, `lplate_F`, `lplate_R`; 17,718 triangles together
- nodes 40; materials with pictures: 8
- Driver: view: free 25 %; the road straight ahead is 66 % free

## Triangles per part (full model)

body 25,905, bonnet 5,812, bootlid 7,419, door_FL 4,483, door_FR 4,481, bumper_F 7,120, bumper_R 3,297, mirror_L 784, mirror_R 784, spoiler 3,273, glass 2,147, lamps 8,103, lamps_glass 2,126, interior 36,167, steering_wheel 3,832, hands 4,876, needle_rpm 116, needle_speed 116, wheel_FL 8,144, wheel_FR 8,144, wheel_RL 8,144, wheel_RR 8,144, caliper_FL 248, caliper_FR 248, caliper_RL 248, caliper_RR 248, wiper_L 444, wiper_R 444, underbody 4,876, crew_driver 2,468, crew_codriver 2,480, lplate_F 544, lplate_R 544, pods 4,496, vent 216, cage 6,106, flap_FL 216, flap_FR 216, flap_RL 216, flap_RR 216

