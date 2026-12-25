# Folk Bogey: report

Written by `tools/report.py` after a build.

| file | triangles | size |
| --- | --- | --- |
| `car.glb` | 216,701 | 7.74 MB |
| `car_lod1.glb` | 60,337 | 2.91 MB |
| `car_lod2.glb` | 11,767 | 0.75 MB |
| `car_proxy.glb` | 530 | 0.01 MB |
| `tex/` | | 1.17 MB |
| all | | 12.58 MB |

- Eye (game axes): [0.345, 1.12, 0.17]
- Exhaust: [[-0.46, 0.24, 1.98]]
- Head lamps: [[-0.6343, 0.6372, -1.8974], [-0.4643, 0.6372, -1.9118], [0.6343, 0.6372, -1.8974], [0.4643, 0.6372, -1.9118]]; driving lamps: [[-0.2872, 0.637, -2.0442], [-0.0992, 0.637, -2.0533], [0.0992, 0.637, -2.0533], [0.2872, 0.637, -2.0442]]
- Brake lamps: [[-0.6607, 0.817, 1.8813], [0.6607, 0.817, 1.8813]]
- Works colours: body `#2c7a3f`, lower flank, roof edge `#1f2123`, grille line, pinstripe, calipers, flaps `#d8352b`
- Parts that come off for the plain road car, each a node of its own: `wing`, `lamp_pod`, `roof_vent`, `pins`, `guard`, `flap_*`, `cage`, `crew_*`, `lplate_*`
- Smallest air round the tyres at rest, straight and at 33 degrees: body 65 mm, suspension and floor 19 mm
- nodes 42 materials 27
- Painted body: paint ['-0.840..0.840', '-1.903..1.934', '0.206..1.400']

## Triangles per part (full model)

body 51,443, bonnet 5,832, bootlid 5,240, door_FL 5,509, door_FR 5,509, bumper_F 4,370, bumper_R 2,392, lplate_F 608, lplate_R 608, mirror_L 592, mirror_R 592, glass 3,906, lamps 6,238, lamps_glass 2,082, interior 33,588, steering_wheel 3,212, hands 4,860, needle_rpm 116, needle_speed 116, wheel_FL 12,920, wheel_FR 12,920, wheel_RL 12,920, wheel_RR 12,920, caliper_FL 384, caliper_FR 384, caliper_RL 384, caliper_RR 384, wiper_L 444, wiper_R 444, flap_FL 180, flap_FR 180, flap_RL 180, flap_RR 180, crew_driver 2,796, crew_codriver 2,808, underbody 5,416, wing 1,454, lamp_pod 6,306, roof_vent 388, pins 1,116, guard 160, cage 4,620

