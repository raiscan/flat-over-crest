# Sorak Baram: report

Written by `tools/report.py` after a build.

| file | triangles | size |
| --- | --- | --- |
| `car.glb` | 145,088 | 3.89 MB |
| `car_lod1.glb` | 45,973 | 1.53 MB |
| `car_lod2.glb` | 12,977 | 0.58 MB |
| `car_proxy.glb` | 584 | 0.03 MB |
| `tex/` | | 2.32 MB |
| all | | 8.36 MB |

- Check (`tools/check.sh`): RESULT all well
- Eye (game axes): [0.37, 1.13, 0.22]
- Exhaust: [[0.3, 0.322, 2.03]]
- Head lamps: [[-0.51, 0.722, -1.9991], [0.51, 0.722, -1.9991]]
- Brake lamps: [[-0.7, 0.847, 1.8431], [0.7, 0.847, 1.8431], [0.0, 1.0231, 1.943]]
- Works colours: `#9ccbe6`, `#17203a`, `#f04e23`
- Smallest air round the tyres, straight and at 33 degrees (only below 90 mm): front at rest 19 mm, front pushed up 0 mm, rear at rest 66 mm, rear pushed up 0 mm
- Nodes that make a rally car of it and can each be left off (nothing else is shaded by them): `wing`, `flap_FL`, `flap_FR`, `flap_RL`, `flap_RR`, `crew_driver`, `crew_codriver`; 8,476 triangles together
- nodes 37; materials with pictures: 7
- Driver: view: free 29 %; the road straight ahead is 67 % free

## Triangles per part (full model)

body 22,573, bonnet 4,885, bootlid 2,873, door_FL 2,828, door_FR 2,826, door_RL 2,761, door_RR 2,763, bumper_F 6,060, bumper_R 3,170, mirror_L 323, mirror_R 323, glass 1,693, lamps 2,780, lamps_glass 1,580, interior 30,478, steering_wheel 4,916, hands 4,876, needle_rpm 4, needle_speed 4, wheel_FL 7,768, wheel_FR 7,768, wheel_RL 7,768, wheel_RR 7,768, caliper_FL 348, caliper_FR 348, caliper_RL 348, caliper_RR 348, wiper_L 460, wiper_R 460, underbody 5,512, crew_driver 2,468, crew_codriver 2,480, wing 2,904, flap_FL 156, flap_FR 156, flap_RL 156, flap_RR 156

## How it is made

`rebuild.sh` makes everything again from the scripts: pictures (`textures.py`), car and its simpler models (`build.py`), checks, this report. `design.py` holds the curves, `body.py` cuts the panels, `aero.py` what stands off the body, `parts.py` and `parts_wheel.py` the small things, `interior.py` the cabin, `layout.py` where each painted face looks into the picture of the livery.

- Smooth panels are thinned out and their points put back on the design surface, so that reflections stay clean (`body.py`, `thin_out`).
- Wheels of one side are stored once in the file (`build.py`, `slim`).
- Big names carry a thin line of the opposite colour: the game recolours lettering that is too close to a player's own paint, but only thin strokes, so thick letters would break up without it.
- Inside the scoops and behind the boxes over the wheels faces get a plain colour, or half words would look out (`build_uv.py`).
- `tools/leak.py` looks all round from the driver's seat for paint that should not be seen from inside.

## Known weak points

- The foam of the cage shows a coarse grain when the light falls along it; the shared cabin picture has no finer one.
- The cage has the woven look the game gives everything in a cabin.
- With the suspension pushed 8 cm up the tyres touch the arches; up to 4 cm they are free.
- On the farthest model the exhaust and the tyres are visibly angular.
