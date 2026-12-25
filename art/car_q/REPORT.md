# Maypole Twostep: report

Written by `tools/report.py` after a build.

| file | triangles | size |
| --- | --- | --- |
| `car.glb` | 151,889 | 3.87 MB |
| `car_lod1.glb` | 42,479 | 1.38 MB |
| `car_lod2.glb` | 12,727 | 0.51 MB |
| `car_proxy.glb` | 564 | 0.03 MB |
| `tex/` | | 2.82 MB |
| all | | 8.60 MB |

- Check (`tools/check.sh`): RESULT all well
- Eye (game axes): [0.37, 1.13, 0.12]
- Exhaust: none
- Head lamps: [[-0.63, 0.72, -2.2109], [0.63, 0.72, -2.2109]]
- Brake lamps: [[-0.6, 0.906, 2.1661], [0.6, 0.906, 2.1661], [0.0, 1.0, 2.2107]]
- Works colours: `#1b1e27`, `#29c7b8`, `#ff8a3c`
- Smallest air round the tyres, straight and at 33 degrees (only below 90 mm): front at rest 27 mm, front pushed up 0 mm, rear at rest 59 mm, rear pushed up 0 mm
- Nodes that make a rally car of it and can each be left off (nothing else is shaded by them): `pods`, `vent`, `fan`, `flap_FL`, `flap_FR`, `flap_RL`, `flap_RR`, `crew_driver`, `crew_codriver`; 11,678 triangles together
- nodes 40; materials with pictures: 7
- Driver: view: free 32 %; the road straight ahead is 54 % free

## Triangles per part (full model)

body 22,028, bonnet 3,420, bootlid 8,652, door_FL 2,979, door_FR 2,990, door_RL 3,220, door_RR 3,228, bumper_F 3,584, bumper_R 3,552, mirror_L 323, mirror_R 323, glass 2,009, lamps 1,978, lamps_glass 1,241, interior 31,622, steering_wheel 4,078, hands 4,876, needle_rpm 4, needle_speed 4, wobble_maypole 1,184, wheel_FL 7,750, wheel_FR 7,750, wheel_RL 7,750, wheel_RR 7,750, caliper_FL 348, caliper_FR 348, caliper_RL 348, caliper_RR 348, wiper_L 460, wiper_R 460, underbody 5,604, crew_driver 2,468, crew_codriver 2,480, pods 5,200, vent 820, fan 86, flap_FL 156, flap_FR 156, flap_RL 156, flap_RR 156

## How it is made

`rebuild.sh` makes everything again from the scripts: ribbons (`tools/ribbons.sh`, only when the shape or the way of the ribbons has changed), pictures (`textures.py`), car and its simpler models (`build.py`), checks, this report. `design.py` holds the curves, `body.py` cuts the panels, `aero.py` the skirts, arches, scoop and lamp row, `parts.py` and `parts_wheel.py` the small things, `interior.py` the cabin, `layout.py` where each painted face looks into the picture of the livery.

## The ribbons

- `ribbons.py` lays two bands on the finished body, from points along the car, and measures for every pixel of the livery how far it is from the middle of each band. Where they meet, one lies on top, the next time the other. Its results are grey pictures in `work/`; `textures.py` turns them into paint and light.
- Paint: the second and the third colour of the livery mask. So the ribbons take whatever colours a player chooses.
- Light: the third and the fourth channel of `paint_nrm.webp`, an arrow per pixel (128 = none). Its length says how strongly this place glows, its direction how far along the ribbon it lies, once round per pulse. `src/gfx/ribbons.ts` turns that arrow with time: forward when the motors push, back and greener when they charge.
- Boards and stickers stay dark: no light under a word.
- The same file throws the light of the ribbons on the ground beside the car, in the dark and in the garage only.
- One flash when the clock starts, a slow breath in the garage, at most two and a half pulses a second flat out.

## The drive (`src/sim/motors.ts`)

One reduction, no gears, no idle speed. The table in `src/sim/tuning.ts` says how much push is left at which motor speed. With the foot off, and more so on the brake, the motors charge. For the sound: `car.rpm` is the speed of the motors (0 to 14,000), `car.power` what they do (1 all the push, -1 all the charging).

## Good to know

- Smooth panels are thinned out and their points put back on the design surface, so that reflections stay clean (`body.py`, `thin_out`).
- Wheels of one side are stored once in the file (`build.py`, `slim`).
- Big names carry a thin line of the opposite colour: the game recolours lettering that is too close to a player's own paint, but only thin strokes, so thick letters would break up without it.
- `needle_rpm` shows the power, not revs: 0 stands in the middle, 1 on the right, -1 on the left.
- The tail lamps cross the gap of the tailgate: their middle belongs to `bootlid` and goes up with it, their ends to `lamps`.
- `wobble_maypole` stands on its own foot, so that the game can let it lean in corners.
- `tools/leak.py` looks all round from the driver's seat for paint that should not be seen from inside.
- `tools/drive.ts` drives sprints, coasting, braking and whole roads beside other cars, without a picture.
