# Brenta Dado (car F)

A boxy five-door hatchback with four driven wheels of about 1990, built by scripts. "Dado" is Italian for a die, and that is its badge: a die seen on its corner with one, two and three pips.

**Our own:** the die badge on the tailgate, the rear pillar and the wheel caps, square lettering with clipped corners, eight flat spokes, box blisters with bevelled corners, a bonnet with a raised middle and six louvred openings, a wing on three stands along the edge of the roof, stripes of three widths that run along the sill, break over the rear blister and climb round the tail lamps. In the cabin amber figures on black dials, blue cloth, "No dice, only notes" on the switch panel and a red lucky die glued on the small instruments.

**Rebuild:** `sh rebuild.sh` (textures, Blender build, check, this report; about a minute), `sh rebuild.sh ship` also copies the set to `assets/car/dado`, `sh rebuild.sh renders` also makes the pictures in `out/renders`. It needs Blender 5 and Python with Pillow. A look at the shape without a graphics card: `blender -b --python quick.py -- front34 rear34`.

**Good to know**

- The game lights every `lamp_glass` in front together with the head lamps, so the amber indicators in the bumper have no clear cover (`lamp_glass_uv` in `build.py`), or they would glow white at night.
- The game turns lettering light or dark when it would vanish against the paint a player chose. It takes wide solid areas for stickers, so our own letters are six per cent see-through (`block` in `textures.py`); without that the large name on the tailgate becomes blotchy on a black car.
- For the same reason the black pillar between the side windows is `trim`, not paint (`black_pillar` in `build.py`).
- The `bootlid` is a whole tailgate with the frame of the rear window; its glass is in the node `glass`, the wiper belongs to the gate, the wing (`wing`) stands on the roof edge.
- The game does not draw the back of a surface, so a car on its side would look hollow from below: a black plate closes the floor (`closed_floor` in `parts.py`), another one lies over the back of the bumper. `render_set.py -- --holes 30_below` shows any gap in magenta.
- Two builds from the same scripts look the same but differ in a few triangles, so compare pictures, not checksums.

## Numbers

Written by `tools/report.py` after a build.

| file | triangles | size |
| --- | --- | --- |
| `car.glb` | 242,272 | 8.94 MB |
| `car_lod1.glb` | 67,936 | 3.27 MB |
| `car_lod2.glb` | 12,739 | 0.84 MB |
| `car_proxy.glb` | 530 | 0.01 MB |
| `tex/` | | 2.46 MB |
| all | | 15.53 MB |

- Eye (game axes): [0.35, 1.13, 0.18]
- Tail pipe: [[-0.4, 0.222, 1.93]]
- Head lamps: [[-0.592, 0.667, -1.8928], [0.592, 0.667, -1.8928]]; driving lamps: [[-0.447, 0.667, -1.9134], [0.447, 0.667, -1.9134]]
- Brake lamps: [[-0.671, 0.6678, 1.8307], [0.671, 0.6678, 1.8307], [0.0, 1.2688, 1.586]]
- Works colours: white `#ece9df`, dark blue `#1c2f66`, red `#d8352b`
- Smallest air round the tyres at rest, straight and at 33 degrees: body 72 mm, cabin 71 mm, suspension and floor 20 mm
- nodes 37 materials 29
- Painted body: paint ['-0.888..0.888', '-1.899..2.009', '0.200..1.444']

## Triangles per part (full model)

body 54,041, bonnet 19,478, bootlid 4,992, door_FL 5,589, door_FR 5,588, door_RL 7,280, door_RR 7,280, bumper_F 13,172, bumper_R 7,562, wing 1,672, mirror_L 592, mirror_R 592, glass 7,770, lamps 9,252, lamps_glass 2,688, interior 36,490, steering_wheel 5,014, hands 4,996, needle_rpm 116, needle_speed 116, wheel_FL 7,996, wheel_FR 7,996, wheel_RL 7,996, wheel_RR 7,996, caliper_FL 348, caliper_FR 348, caliper_RL 348, caliper_RR 348, wiper_L 460, wiper_R 460, flap_FL 156, flap_FR 156, flap_RL 156, flap_RR 156, crew_driver 2,776, crew_codriver 2,788, underbody 7,508

